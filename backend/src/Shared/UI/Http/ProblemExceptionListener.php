<?php

declare(strict_types=1);

namespace App\Shared\UI\Http;

use App\Todo\Domain\TodoKeyOverflow;
use App\Todo\Domain\TodoNotFound;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Messenger\Exception\HandlerFailedException;
use Symfony\Component\Validator\Exception\ValidationFailedException;

/**
 * Renders every error as application/problem+json, whatever the Accept header says; the backend serves only the API.
 *
 * Runs after the error logger (priority 0) and before Symfony's error renderer (priority -128).
 */
#[AsEventListener(event: KernelEvents::EXCEPTION, priority: -64)]
final readonly class ProblemExceptionListener
{
    /** HTTP status of domain exceptions; the domain classes know nothing about HTTP. */
    private const array DOMAIN_STATUS = [
        TodoNotFound::class => 404,
        TodoKeyOverflow::class => 409,
    ];

    public function __construct(#[Autowire('%kernel.debug%')] private bool $debug)
    {
    }

    public function __invoke(ExceptionEvent $event): void
    {
        $exception = $event->getThrowable();
        // Messenger wraps exceptions thrown by handlers.
        if ($exception instanceof HandlerFailedException) {
            $exception = $exception->getPrevious() ?? $exception;
        }

        if ($exception instanceof HttpExceptionInterface) {
            $previous = $exception->getPrevious();
            $body = $previous instanceof ValidationFailedException ? self::validationProblem($previous) : [];
            $response = Problem::response($exception->getStatusCode(), $exception->getMessage(), $body, $exception->getHeaders());
        } elseif (isset(self::DOMAIN_STATUS[$exception::class])) {
            $response = Problem::response(self::DOMAIN_STATUS[$exception::class], $exception->getMessage());
        } elseif ($exception instanceof UniqueConstraintViolationException) {
            // Thrown by the flush in the doctrine_transaction middleware, after the handler, so Messenger does not wrap it.
            $response = Problem::response(409, 'The resource already exists.');
        } else {
            $response = Problem::response(500, $this->debug ? $exception->getMessage() : null);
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
