<?php

declare(strict_types=1);

namespace App\Shared\UI\Http;

use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Security\Core\Exception\AuthenticationException;
use Symfony\Component\Security\Http\EntryPoint\AuthenticationEntryPointInterface;
use Symfony\Component\Security\Http\Util\TargetPathTrait;

/**
 * A protected path without a session answers 401 Problem instead of redirecting to a login form.
 */
final class AuthenticationEntryPoint implements AuthenticationEntryPointInterface
{
    use TargetPathTrait;

    public function start(Request $request, ?AuthenticationException $authException = null): Response
    {
        // On a safe method the firewall has just saved the URL for a redirect after login, which an API never does.
        // Removing it leaves the session empty, so the 401 does not start a session (and the healthcheck no session
        // file). Other methods save nothing, and touching the session there would start one.
        if ($request->hasSession() && $request->getSession()->isStarted()) {
            $this->removeTargetPath($request->getSession(), 'main');
        }

        return Problem::response(401, 'Log in to access this resource.');
    }
}
