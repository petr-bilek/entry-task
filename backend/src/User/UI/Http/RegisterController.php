<?php

declare(strict_types=1);

namespace App\User\UI\Http;

use App\Shared\Domain\UserId;
use App\User\Application\GetCurrentUser;
use App\User\Application\RegisterUser;
use App\User\Application\UserView;
use App\User\Domain\UserRepository;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Messenger\MessageBusInterface;
use Symfony\Component\Messenger\Stamp\HandledStamp;
use Symfony\Component\Routing\Attribute\Route;

#[AsController]
final readonly class RegisterController
{
    public function __construct(
        private MessageBusInterface $commandBus,
        private MessageBusInterface $queryBus,
        private UserRepository $users,
        private Security $security,
    ) {
    }

    #[Route('/api/auth/register', name: 'api_auth_register', methods: ['POST'])]
    public function __invoke(#[MapRequestPayload(acceptFormat: 'json')] RegisterRequest $request): JsonResponse
    {
        $userId = UserId::generate();
        $this->commandBus->dispatch(new RegisterUser($userId, $request->username, $request->password));

        // The entity is loaded only for Security, the response goes through the query (D5).
        $this->security->login($this->users->get($userId), 'json_login', 'main');

        $user = $this->queryBus->dispatch(new GetCurrentUser($userId))->last(HandledStamp::class)?->getResult();
        \assert($user instanceof UserView);

        return new JsonResponse($user, 201);
    }
}
