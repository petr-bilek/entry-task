<?php

declare(strict_types=1);

namespace App\User\Infrastructure;

use App\User\Domain\User;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Security\Core\Exception\UnsupportedUserException;
use Symfony\Component\Security\Core\Exception\UserNotFoundException;
use Symfony\Component\Security\Core\User\UserInterface;
use Symfony\Component\Security\Core\User\UserProviderInterface;

/**
 * Login looks the username up regardless of letter case; the session refreshes the user by id.
 *
 * @implements UserProviderInterface<User>
 */
final readonly class UserProvider implements UserProviderInterface
{
    public function __construct(private EntityManagerInterface $entityManager)
    {
    }

    /**
     * Called by json_login with the username as typed (not trimmed), and by RegisterController with the trimmed
     * username it has just registered. A username no account can have (a space, a null byte) is not looked up and
     * gets the same 401 as an unknown one.
     */
    public function loadUserByIdentifier(string $identifier): User
    {
        if (1 !== preg_match(User::USERNAME_PATTERN, $identifier)) {
            throw new UserNotFoundException();
        }

        return $this->entityManager->getRepository(User::class)->findOneBy(['usernameCanonical' => User::canonicalize($identifier)])
            ?? throw new UserNotFoundException();
    }

    public function refreshUser(UserInterface $user): User
    {
        if (!$user instanceof User) {
            throw new UnsupportedUserException();
        }

        return $this->entityManager->find(User::class, $user->getUserIdentifier()) ?? throw new UserNotFoundException();
    }

    public function supportsClass(string $class): bool
    {
        return User::class === $class || is_subclass_of($class, User::class);
    }
}
