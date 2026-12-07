<?php

declare(strict_types=1);

namespace App\User\UI\Http;

use App\Shared\Domain\UserId;
use App\User\Application\GetCurrentUser;
use App\User\Application\UserView;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\Messenger\MessageBusInterface;
use Symfony\Component\Messenger\Stamp\HandledStamp;
use Symfony\Component\Routing\Attribute\Route;

#[AsController]
final readonly class MeController
{
    public function __construct(private MessageBusInterface $queryBus)
    {
    }

    #[Route('/api/me', name: 'api_me', methods: ['GET'])]
    public function __invoke(UserId $userId): JsonResponse
    {
        $user = $this->queryBus->dispatch(new GetCurrentUser($userId))->last(HandledStamp::class)?->getResult();
        \assert($user instanceof UserView);

        return new JsonResponse($user);
    }
}
