<?php

declare(strict_types=1);

namespace App\User\UI\Http;

use App\Shared\Application\QueryBus;
use App\Shared\Domain\UserId;
use App\User\Application\GetCurrentUser;
use App\User\Application\RegisterUser;
use App\User\Application\UserDto;
use App\User\Domain\UserRepository;
use Nelmio\ApiDocBundle\Attribute\Model;
use OpenApi\Attributes as OA;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Messenger\MessageBusInterface;
use Symfony\Component\Routing\Attribute\Route;

#[AsController]
final readonly class RegisterController
{
    public function __construct(
        private MessageBusInterface $commandBus,
        private QueryBus $queryBus,
        private UserRepository $users,
        private Security $security,
    ) {
    }

    #[OA\Response(response: 201, description: 'Registered and logged in; the response sets the session cookie.', content: new Model(type: UserDto::class))]
    #[OA\Response(response: 400, ref: '#/components/responses/BadRequest')]
    #[OA\Response(response: 403, ref: '#/components/responses/ForeignOrigin')]
    #[OA\Response(response: 409, description: 'The username is taken.', content: new OA\MediaType(mediaType: 'application/problem+json', schema: new OA\Schema(ref: '#/components/schemas/Problem')))]
    #[OA\Response(response: 415, ref: '#/components/responses/UnsupportedMediaType')]
    #[OA\Response(response: 422, ref: '#/components/responses/ValidationFailed')]
    #[Route('/api/auth/register', name: 'api_auth_register', methods: ['POST'])]
    public function __invoke(#[MapRequestPayload(acceptFormat: 'json')] RegisterRequest $request): JsonResponse
    {
        $userId = UserId::generate();
        $this->commandBus->dispatch(new RegisterUser($userId, $request->username, $request->password));

        // The entity is loaded only for Security, the response goes through the query.
        $this->security->login($this->users->get($userId), 'json_login', 'main');

        return new JsonResponse($this->queryBus->ask(new GetCurrentUser($userId)), 201);
    }
}
