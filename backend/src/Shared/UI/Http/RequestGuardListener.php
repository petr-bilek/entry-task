<?php

declare(strict_types=1);

namespace App\Shared\UI\Http;

use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\UnsupportedMediaTypeHttpException;
use Symfony\Component\HttpKernel\KernelEvents;

/**
 * CSRF defence for writes: a foreign Origin gets 403 and a body must be JSON (415).
 *
 * It checks every path, not only /api: the router decodes the path, so a prefix test on the raw path
 * would let /%61pi/auth/login through. The backend serves only the API.
 * Priority 16 runs after routing (32) and before the firewall (8), so it covers login and logout too.
 * A request without Origin passes: browsers always send it on writes, curl and tests do not.
 */
#[AsEventListener(event: KernelEvents::REQUEST, priority: 16)]
final class RequestGuardListener
{
    public function __invoke(RequestEvent $event): void
    {
        $request = $event->getRequest();
        if (!$event->isMainRequest() || $request->isMethodSafe()) {
            return;
        }

        $origin = $request->headers->get('Origin');
        $expected = $request->getSchemeAndHttpHost();
        if (null !== $origin && $origin !== $expected) {
            throw new AccessDeniedHttpException(\sprintf('Origin "%s" does not match the API origin "%s".', $origin, $expected));
        }

        // Writes without a body (logout, delete) need no Content-Type.
        if ('' !== $request->getContent() && 'json' !== $request->getContentTypeFormat()) {
            throw new UnsupportedMediaTypeHttpException('The request body must be JSON (Content-Type: application/json).');
        }
    }
}
