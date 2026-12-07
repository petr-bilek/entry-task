<?php

declare(strict_types=1);

namespace App\User\UI\Http;

use App\Shared\Domain\UserId;
use App\User\Application\GetCurrentUser;
use App\User\Application\UserView;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Messenger\MessageBusInterface;
use Symfony\Component\Messenger\Stamp\HandledStamp;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Http\Authentication\AuthenticationSuccessHandlerInterface;

/**
 * json_login answers 200 with the User.
 */
final readonly class LoginSuccessHandler implements AuthenticationSuccessHandlerInterface
{
    public function __construct(private MessageBusInterface $queryBus)
    {
    }

    public function onAuthenticationSuccess(Request $request, TokenInterface $token): JsonResponse
    {
        $query = new GetCurrentUser(UserId::fromString($token->getUserIdentifier()));
        $user = $this->queryBus->dispatch($query)->last(HandledStamp::class)?->getResult();
        \assert($user instanceof UserView);

        return new JsonResponse($user);
    }
}
