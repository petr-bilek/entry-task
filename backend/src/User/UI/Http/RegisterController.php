<?php

declare(strict_types=1);

namespace App\User\UI\Http;

use App\Shared\Domain\UserId;
use App\User\Application\RegisterUser;
use App\User\Domain\UserRepository;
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
        private UserRepository $users,
        private Security $security,
    ) {
    }

    #[Route('/api/auth/register', name: 'api_auth_register', methods: ['POST'])]
    public function __invoke(#[MapRequestPayload(acceptFormat: 'json')] RegisterRequest $request): JsonResponse
    {
        $userId = UserId::generate();
        $this->commandBus->dispatch(new RegisterUser($userId, $request->username, $request->password));

        // The entity is loaded only for Security. The login answers through LoginSuccessHandler (the User from
        // GetCurrentUser, D5); registration returns that response as 201.
        $response = $this->security->login($this->users->get($userId), 'json_login', 'main');
        \assert($response instanceof JsonResponse);

        return $response->setStatusCode(201);
    }
}
