<?php

declare(strict_types=1);

namespace App\User\UI\Http;

use App\Shared\Application\QueryBus;
use App\Shared\Domain\UserId;
use App\User\Application\GetCurrentUser;
use App\User\Application\UserDto;
use Nelmio\ApiDocBundle\Attribute\Model;
use OpenApi\Attributes as OA;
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
    #[OA\RequestBody(required: true, content: new OA\JsonContent(required: ['username', 'password'], properties: [
        new OA\Property(property: 'username', type: 'string'),
        new OA\Property(property: 'password', type: 'string'),
    ]))]
    #[OA\Response(response: 200, description: 'Logged in; the response sets the session cookie.', content: new Model(type: UserDto::class))]
    #[OA\Response(response: 400, description: 'The body is not valid JSON or lacks username or password.', content: new OA\MediaType(mediaType: 'application/problem+json', schema: new OA\Schema(ref: '#/components/schemas/Problem')))]
    #[OA\Response(response: 401, description: 'Wrong username or password.', content: new OA\MediaType(mediaType: 'application/problem+json', schema: new OA\Schema(ref: '#/components/schemas/Problem')))]
    #[OA\Response(response: 403, ref: '#/components/responses/ForeignOrigin')]
    #[OA\Response(response: 415, ref: '#/components/responses/UnsupportedMediaType')]
    #[OA\Response(response: 429, description: 'Too many login attempts; try again in a minute.', content: new OA\MediaType(mediaType: 'application/problem+json', schema: new OA\Schema(ref: '#/components/schemas/Problem')))]
    #[Route('/api/auth/login', name: 'api_auth_login', methods: ['POST'], format: 'json')]
    public function __invoke(UserId $userId): JsonResponse
    {
        return new JsonResponse($this->queryBus->ask(new GetCurrentUser($userId)));
    }
}
