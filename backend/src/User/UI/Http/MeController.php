<?php

declare(strict_types=1);

namespace App\User\UI\Http;

use App\Shared\Application\QueryBus;
use App\Shared\Domain\UserId;
use App\User\Application\GetCurrentUser;
use App\User\Application\UserDto;
use Nelmio\ApiDocBundle\Attribute\Model;
use Nelmio\ApiDocBundle\Attribute\Security;
use OpenApi\Attributes as OA;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\Routing\Attribute\Route;

#[AsController]
#[Security(name: 'session')]
final readonly class MeController
{
    public function __construct(private QueryBus $queryBus)
    {
    }

    #[OA\Response(response: 200, description: 'The logged-in user.', content: new Model(type: UserDto::class))]
    #[OA\Response(response: 401, ref: '#/components/responses/Unauthorized')]
    #[Route('/api/me', name: 'api_me', methods: ['GET'])]
    public function __invoke(UserId $userId): JsonResponse
    {
        return new JsonResponse($this->queryBus->ask(new GetCurrentUser($userId)));
    }
}
