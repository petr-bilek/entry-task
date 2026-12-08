<?php

declare(strict_types=1);

namespace App\Tests\Shared;

use App\Todo\Domain\InvalidTodo;
use App\Todo\Domain\TodoKeyOverflow;
use App\Todo\Domain\TodoNotFound;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\ServiceUnavailableHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\HttpKernel\HttpKernelInterface;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Messenger\Envelope;
use Symfony\Component\Messenger\Exception\HandlerFailedException;

/**
 * The exception event goes through the application's dispatcher, so the listeners run in their real order.
 */
final class ProblemExceptionListenerTest extends KernelTestCase
{
    public function testUnwrapsExceptionThrownByMessageHandler(): void
    {
        $response = $this->dispatch(new HandlerFailedException(new Envelope(new \stdClass()), [new ConflictHttpException('Taken.')]));

        self::assertSame(409, $response->getStatusCode());
        self::assertSame('application/problem+json', $response->headers->get('Content-Type'));
    }

    /**
     * @return iterable<string, array{\Throwable, class-string<HttpExceptionInterface>, int}>
     */
    public static function domainExceptions(): iterable
    {
        yield 'missing todo' => [TodoNotFound::withKey('ZEN00001'), NotFoundHttpException::class, 404];
        yield 'no keys left' => [new TodoKeyOverflow('No todo keys are left.'), ConflictHttpException::class, 409];
        yield 'invalid todo' => [new InvalidTodo('The title must not be blank.'), UnprocessableEntityHttpException::class, 422];
    }

    /**
     * @param class-string<HttpExceptionInterface> $httpException
     */
    #[DataProvider('domainExceptions')]
    public function testDomainExceptionIsAClientErrorWhenSymfonyLogsIt(\Throwable $exception, string $httpException, int $status): void
    {
        $logged = null;
        $dispatcher = static::getContainer()->get('event_dispatcher');
        // Added after Symfony's ErrorListener at its priority 0, so it sees the exception that listener has just logged:
        // an HTTP exception below 500 is not logged as critical.
        $dispatcher->addListener(KernelEvents::EXCEPTION, static function (ExceptionEvent $event) use (&$logged): void {
            $logged = $event->getThrowable();
        });

        $response = $this->dispatch(new HandlerFailedException(new Envelope(new \stdClass()), [$exception]));

        self::assertInstanceOf($httpException, $logged);
        self::assertSame($status, $response->getStatusCode());
        $body = json_decode((string) $response->getContent(), true, flags: \JSON_THROW_ON_ERROR);
        \assert(\is_array($body));
        self::assertSame($exception->getMessage(), $body['detail'] ?? null);
    }

    /**
     * @return iterable<string, array{\Throwable, int}>
     */
    public static function serverErrors(): iterable
    {
        yield 'any exception' => [new \RuntimeException('secret detail'), 500];
        yield '5xx HTTP exception' => [new ServiceUnavailableHttpException(null, 'secret detail'), 503];
    }

    #[DataProvider('serverErrors')]
    public function testServerErrorHidesTheException(\Throwable $exception, int $status): void
    {
        $response = $this->dispatch($exception);

        self::assertSame($status, $response->getStatusCode());
        self::assertSame('application/problem+json', $response->headers->get('Content-Type'));
        $content = (string) $response->getContent();
        $body = json_decode($content, true, flags: \JSON_THROW_ON_ERROR);
        \assert(\is_array($body));
        self::assertArrayNotHasKey('detail', $body);
        self::assertStringNotContainsString('secret detail', $content);
    }

    private function dispatch(\Throwable $exception): Response
    {
        $kernel = self::$booted ? self::$kernel : self::bootKernel();
        \assert(null !== $kernel);
        $event = new ExceptionEvent($kernel, Request::create('/api/x'), HttpKernelInterface::MAIN_REQUEST, $exception);

        $dispatcher = static::getContainer()->get('event_dispatcher');
        $dispatcher->dispatch($event, KernelEvents::EXCEPTION);

        $response = $event->getResponse();
        self::assertNotNull($response);

        return $response;
    }
}
