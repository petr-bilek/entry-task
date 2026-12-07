<?php

declare(strict_types=1);

namespace App\User\Infrastructure;

use App\Shared\Domain\UserId;
use App\User\Domain\User;
use App\User\Domain\UserRepository;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\EntityNotFoundException;

final readonly class DoctrineUserRepository implements UserRepository
{
    public function __construct(private EntityManagerInterface $entityManager)
    {
    }

    public function add(User $user): void
    {
        $this->entityManager->persist($user);
    }

    public function get(UserId $id): User
    {
        return $this->entityManager->find(User::class, $id->value)
            ?? throw EntityNotFoundException::fromClassNameAndIdentifier(User::class, [$id->toString()]);
    }
}
