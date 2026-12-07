<?php

declare(strict_types=1);

namespace App\User\UI\Http;

use App\Shared\Application\QueryBus;
use App\Shared\Domain\UserId;
use App\User\Application\GetCurrentUser;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\Routing\Attribute\Route;

#[AsController]
final readonly class MeController
{
    public function __construct(private QueryBus $queryBus)
    {
    }

    #[Route('/api/me', name: 'api_me', methods: ['GET'])]
    public function __invoke(UserId $userId): JsonResponse
    {
        return new JsonResponse($this->queryBus->ask(new GetCurrentUser($userId)));
    }
}
