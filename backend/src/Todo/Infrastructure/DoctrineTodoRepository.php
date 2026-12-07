<?php

declare(strict_types=1);

namespace App\Todo\Infrastructure;

use App\Shared\Domain\UserId;
use App\Todo\Domain\Todo;
use App\Todo\Domain\TodoKey;
use App\Todo\Domain\TodoNotFound;
use App\Todo\Domain\TodoRepository;
use App\User\Domain\User;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

final readonly class DoctrineTodoRepository implements TodoRepository
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        #[Autowire(env: 'TODO_KEY_PREFIX')] private string $keyPrefix,
        #[Autowire(env: 'TODO_KEY_DIGITS')] private string $keyDigits,
    ) {
    }

    /**
     * Runs inside the command's transaction (doctrine_transaction), so the lock is held until the todo is saved and
     * an exception rolls the counter back.
     */
    public function nextKey(UserId $userId): TodoKey
    {
        $connection = $this->entityManager->getConnection();
        $params = ['userId' => $userId->toString()];

        // Creates the row for the first todo; a concurrent first insert waits for the other one and does nothing.
        $connection->executeStatement(
            'INSERT INTO todo_key_counter (user_id, last_number) VALUES (:userId, 0) ON CONFLICT DO NOTHING',
            $params,
        );
        /** @var int $lastNumber */
        $lastNumber = $connection->fetchOne('SELECT last_number FROM todo_key_counter WHERE user_id = :userId FOR UPDATE', $params);

        $number = $lastNumber + 1;
        $key = TodoKey::create($this->keyPrefix, $this->keyDigits, $number);
        $connection->executeStatement(
            'UPDATE todo_key_counter SET last_number = :number WHERE user_id = :userId',
            $params + ['number' => $number],
        );

        return $key;
    }

    public function owner(UserId $userId): User
    {
        return $this->entityManager->getReference(User::class, $userId->value)
            ?? throw new \LogicException(\sprintf('No reference to user "%s".', $userId->toString()));
    }

    public function add(Todo $todo): void
    {
        $this->entityManager->persist($todo);
    }

    public function get(UserId $userId, string $key): Todo
    {
        return $this->entityManager->getRepository(Todo::class)->findOneBy(['user' => $userId->value, 'key' => $key])
            ?? throw TodoNotFound::withKey($key);
    }

    public function remove(Todo $todo): void
    {
        $this->entityManager->remove($todo);
    }
}
