<?php

declare(strict_types=1);

namespace App\User\UI\Http;

use App\Shared\UI\Http\Problem;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Security\Core\Exception\AuthenticationException;
use Symfony\Component\Security\Core\Exception\TooManyLoginAttemptsAuthenticationException;
use Symfony\Component\Security\Http\Authentication\AuthenticationFailureHandlerInterface;

/**
 * Wrong password and unknown username get the same 401, so the response does not tell which usernames exist.
 */
final class LoginFailureHandler implements AuthenticationFailureHandlerInterface
{
    public function onAuthenticationFailure(Request $request, AuthenticationException $exception): Response
    {
        $status = $exception instanceof TooManyLoginAttemptsAuthenticationException ? 429 : 401;

        return Problem::response($status, strtr($exception->getMessageKey(), $exception->getMessageData()));
    }
}
