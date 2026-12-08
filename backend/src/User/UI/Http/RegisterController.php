<?php

declare(strict_types=1);

namespace App\User\UI\Http;

use App\Shared\Application\QueryBus;
use App\Shared\Domain\UserId;
use App\User\Application\GetCurrentUser;
use App\User\Application\RegisterUser;
use App\User\Application\UserDto;
use Nelmio\ApiDocBundle\Attribute\Model;
use OpenApi\Attributes as OA;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Messenger\MessageBusInterface;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Core\User\UserInterface;
use Symfony\Component\Security\Core\User\UserProviderInterface;

#[AsController]
final readonly class RegisterController
{
    /**
     * @param UserProviderInterface<UserInterface> $userProvider the firewall's, which also loads the user at login
     */
    public function __construct(
        private MessageBusInterface $commandBus,
        private QueryBus $queryBus,
        private UserProviderInterface $userProvider,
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

        // Logged in like json_login does it: the user comes from the firewall's provider, the response from the query.
        $user = $this->userProvider->loadUserByIdentifier($request->username);
        // Only the account this request has just created: should registration and the provider ever read a username
        // differently, this fails instead of logging in to someone else's account.
        if ($user->getUserIdentifier() !== $userId->toString()) {
            throw new \LogicException(\sprintf('The username "%s" did not lead to the user just registered.', $request->username));
        }
        $this->security->login($user, 'json_login', 'main');

        return new JsonResponse($this->queryBus->ask(new GetCurrentUser($userId)), 201);
    }
}
