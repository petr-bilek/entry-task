<?php

declare(strict_types=1);

namespace App\User\UI\Http;

use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Security\Http\Event\LogoutEvent;

/**
 * The firewall ends the session; this answers 204 instead of the default redirect (priority 64).
 */
#[AsEventListener(event: LogoutEvent::class, priority: 65)]
final class LogoutListener
{
    public function __invoke(LogoutEvent $event): void
    {
        $event->setResponse(new Response(status: 204));
    }
}
