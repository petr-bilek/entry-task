<?php

declare(strict_types=1);

namespace App\Shared\UI\Http;

use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Messenger\Exception\HandlerFailedException;
use Symfony\Component\Serializer\Normalizer\NormalizerInterface;
use Symfony\Component\Validator\Exception\ValidationFailedException;

/**
 * Renders every error under /api as application/problem+json, whatever the Accept header says.
 *
 * Runs after the error logger (priority 0) and before Symfony's error renderer (priority -128).
 */
#[AsEventListener(event: KernelEvents::EXCEPTION, priority: -64)]
final readonly class ProblemExceptionListener
{
    public function __construct(
        private NormalizerInterface $normalizer,
        #[Autowire('%kernel.debug%')]
        private bool $debug,
    ) {
    }

    public function __invoke(ExceptionEvent $event): void
    {
        if (!str_starts_with($event->getRequest()->getPathInfo(), '/api/')) {
            return;
        }

        $exception = $event->getThrowable();
        // Messenger wraps exceptions thrown by handlers.
        if ($exception instanceof HandlerFailedException) {
            $exception = $exception->getPrevious() ?? $exception;
        }

        if ($exception instanceof HttpExceptionInterface) {
            $previous = $exception->getPrevious();
            $body = $previous instanceof ValidationFailedException
                ? (array) $this->normalizer->normalize($previous->getViolations())
                : [];
            $response = Problem::response($exception->getStatusCode(), $exception->getMessage(), $body, $exception->getHeaders());
        } elseif ($exception instanceof UniqueConstraintViolationException) {
            // Thrown by the flush in the doctrine_transaction middleware, after the handler, so Messenger does not wrap it.
            $response = Problem::response(409, 'The resource already exists.');
        } else {
            $response = Problem::response(500, $this->debug ? $exception->getMessage() : null);
        }

        $event->setResponse($response);
    }
}
