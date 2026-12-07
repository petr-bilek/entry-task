<?php

declare(strict_types=1);

namespace App\User\UI\Http;

use App\Shared\Application\QueryBus;
use App\Shared\Domain\UserId;
use App\User\Application\GetCurrentUser;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\Routing\Attribute\Route;

/**
 * json_login on the firewall checks the credentials; only a successful login reaches this controller.
 */
#[AsController]
final readonly class LoginController
{
    public function __construct(private QueryBus $queryBus)
    {
    }

    // json_login handles only JSON requests; the format keeps an empty body there (400) instead of here.
    #[Route('/api/auth/login', name: 'api_auth_login', methods: ['POST'], format: 'json')]
    public function __invoke(UserId $userId): JsonResponse
    {
        return new JsonResponse($this->queryBus->ask(new GetCurrentUser($userId)));
    }
}
