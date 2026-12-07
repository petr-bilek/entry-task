<?php

declare(strict_types=1);

namespace App\User\Application;

use App\User\Domain\User;
use App\User\Domain\UserRepository;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;
use Symfony\Component\PasswordHasher\Hasher\PasswordHasherFactoryInterface;

/**
 * A taken username fails on the unique username_canonical at flush: 409, also when two registrations race.
 */
#[AsMessageHandler(bus: 'command.bus')]
final readonly class RegisterUserHandler
{
    public function __construct(
        private UserRepository $users,
        private PasswordHasherFactoryInterface $hashers,
    ) {
    }

    public function __invoke(RegisterUser $command): void
    {
        $hash = $this->hashers->getPasswordHasher(User::class)->hash($command->password);
        $this->users->add(new User($command->userId, $command->username, $hash));
    }
}
