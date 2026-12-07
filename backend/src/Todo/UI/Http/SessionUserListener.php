<?php

declare(strict_types=1);

namespace App\Todo\UI\Http;

use App\Shared\UI\Http\Problem;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Uid\Uuid;

/**
 * A todo request may name the user it expects in X-User-Id: a tab left open from another account gets 409
 * before anything is read or written. Without the header nothing is checked.
 *
 * Priority 0 runs after the firewall (8), which answers 401 without a session. It matches route names, not the
 * raw path, which an encoded path could get around.
 */
#[AsEventListener(event: KernelEvents::REQUEST)]
final readonly class SessionUserListener
{
    public function __construct(private Security $security)
    {
    }

    public function __invoke(RequestEvent $event): void
    {
        $request = $event->getRequest();
        $expected = $request->headers->get('X-User-Id');
        if (null === $expected || !$event->isMainRequest() || !str_starts_with($request->attributes->getString('_route'), 'api_todos_')) {
            return;
        }

        // Compared as UUIDs, so letter case does not matter; anything that is not a UUID is a mismatch.
        // The user identifier is the id (User::getUserIdentifier()).
        $userId = $this->security->getUser()?->getUserIdentifier();
        if (null === $userId || !Uuid::isValid($expected) || !Uuid::fromString($expected)->equals(Uuid::fromString($userId))) {
            $event->setResponse(Problem::response(409, 'The session belongs to another user than X-User-Id.', [
                'type' => 'urn:zentask:problem:session-user-mismatch',
            ]));
        }
    }
}
