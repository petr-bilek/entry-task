<?php

declare(strict_types=1);

namespace App\Tests\Shared;

use App\Todo\Domain\TodoNotFound;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\ServiceUnavailableHttpException;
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

    public function testDomainExceptionIsAClientErrorWhenSymfonyLogsIt(): void
    {
        $logged = null;
        $dispatcher = static::getContainer()->get('event_dispatcher');
        // Added after Symfony's ErrorListener at its priority 0, so it sees the exception that listener has just logged:
        // an HTTP exception below 500 is logged as an error, anything else as critical.
        $dispatcher->addListener(KernelEvents::EXCEPTION, static function (ExceptionEvent $event) use (&$logged): void {
            $logged = $event->getThrowable();
        });

        $response = $this->dispatch(new HandlerFailedException(new Envelope(new \stdClass()), [TodoNotFound::withKey('ZEN00001')]));

        self::assertInstanceOf(NotFoundHttpException::class, $logged);
        self::assertSame(404, $response->getStatusCode());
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
