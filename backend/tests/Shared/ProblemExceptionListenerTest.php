<?php

declare(strict_types=1);

namespace App\Tests\Shared;

use App\Shared\UI\Http\ProblemExceptionListener;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\HttpKernelInterface;
use Symfony\Component\Messenger\Envelope;
use Symfony\Component\Messenger\Exception\HandlerFailedException;

final class ProblemExceptionListenerTest extends KernelTestCase
{
    public function testUnwrapsExceptionThrownByMessageHandler(): void
    {
        $wrapped = new HandlerFailedException(new Envelope(new \stdClass()), [new ConflictHttpException('Taken.')]);
        $event = new ExceptionEvent(self::bootKernel(), Request::create('/api/x'), HttpKernelInterface::MAIN_REQUEST, $wrapped);

        static::getContainer()->get(ProblemExceptionListener::class)($event);

        $response = $event->getResponse();
        self::assertNotNull($response);
        self::assertSame(409, $response->getStatusCode());
        self::assertSame('application/problem+json', $response->headers->get('Content-Type'));
    }

    public function testServerErrorOutsideDebugHidesTheException(): void
    {
        $event = new ExceptionEvent(self::bootKernel(), Request::create('/api/x'), HttpKernelInterface::MAIN_REQUEST, new \RuntimeException('secret detail'));

        (new ProblemExceptionListener(false))($event);

        $response = $event->getResponse();
        self::assertNotNull($response);
        self::assertSame(500, $response->getStatusCode());
        self::assertSame('application/problem+json', $response->headers->get('Content-Type'));
        $content = (string) $response->getContent();
        $body = json_decode($content, true, flags: \JSON_THROW_ON_ERROR);
        \assert(\is_array($body));
        self::assertArrayNotHasKey('detail', $body);
        self::assertStringNotContainsString('secret detail', $content);
    }
}
