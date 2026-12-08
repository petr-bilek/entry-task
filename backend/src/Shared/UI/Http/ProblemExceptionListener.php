<?php

declare(strict_types=1);

namespace App\Shared\UI\Http;

use App\Todo\Domain\TodoKeyOverflow;
use App\Todo\Domain\TodoNotFound;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Messenger\Exception\HandlerFailedException;
use Symfony\Component\Validator\Exception\ValidationFailedException;

/**
 * Renders every error as application/problem+json, whatever the Accept header says; the backend serves only the API.
 *
 * Two steps around Symfony's ErrorListener, which logs at priority 0 and renders at -128: toHttpException() runs
 * before the log, so a missing todo is logged as a client error and not as a critical one; __invoke() renders the
 * response before Symfony's error page.
 */
#[AsEventListener(event: KernelEvents::EXCEPTION, method: 'toHttpException', priority: 1)]
#[AsEventListener(event: KernelEvents::EXCEPTION, priority: -64)]
final readonly class ProblemExceptionListener
{
    /** HTTP status of domain exceptions; the domain classes know nothing about HTTP. */
    private const array DOMAIN_STATUS = [
        TodoNotFound::class => 404,
        TodoKeyOverflow::class => 409,
    ];

    public function toHttpException(ExceptionEvent $event): void
    {
        $exception = $event->getThrowable();
        // Messenger wraps exceptions thrown by handlers.
        if ($exception instanceof HandlerFailedException) {
            $exception = $exception->getPrevious() ?? $exception;
        }

        if (isset(self::DOMAIN_STATUS[$exception::class])) {
            $exception = HttpException::fromStatusCode(self::DOMAIN_STATUS[$exception::class], $exception->getMessage(), $exception);
        } elseif ($exception instanceof UniqueConstraintViolationException) {
            // Thrown by the flush in the doctrine_transaction middleware, after the handler, so Messenger does not wrap it.
            $exception = new ConflictHttpException('The resource already exists.', $exception);
        }

        $event->setThrowable($exception);
    }

    /**
     * Anything that is not an HTTP exception by now is a bug: 500 without the message, which stays in the log. A 5xx HTTP
     * exception does not show its message either.
     */
    public function __invoke(ExceptionEvent $event): void
    {
        $exception = $event->getThrowable();

        if ($exception instanceof HttpExceptionInterface) {
            $status = $exception->getStatusCode();
            $previous = $exception->getPrevious();
            $body = $previous instanceof ValidationFailedException ? self::validationProblem($previous) : [];
            $response = Problem::response($status, $status >= 500 ? null : $exception->getMessage(), $body, $exception->getHeaders());
        } else {
            $response = Problem::response(500);
        }

        $event->setResponse($response);
    }

    /**
     * Only the path and the message: Symfony's normalizer would also return the invalid value, e.g. a password.
     *
     * @return array<string, mixed>
     */
    private static function validationProblem(ValidationFailedException $exception): array
    {
        $violations = [];
        foreach ($exception->getViolations() as $violation) {
            $violations[] = ['propertyPath' => $violation->getPropertyPath(), 'title' => (string) $violation->getMessage()];
        }

        return ['type' => 'https://symfony.com/errors/validation', 'title' => 'Validation Failed', 'violations' => $violations];
    }
}
