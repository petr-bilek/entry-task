<?php

declare(strict_types=1);

namespace App\User\UI\Http;

use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\Routing\Attribute\Route;

/**
 * The route only makes the path exist and limits it to POST (GET gets 405): the firewall logs out and
 * LogoutListener answers 204 before any controller runs.
 */
#[AsController]
final class LogoutController
{
    #[Route('/api/auth/logout', name: 'api_auth_logout', methods: ['POST'])]
    public function __invoke(): never
    {
        throw new \LogicException('The firewall handles logout.');
    }
}
