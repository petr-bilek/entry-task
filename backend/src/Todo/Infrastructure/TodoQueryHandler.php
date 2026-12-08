<?php

declare(strict_types=1);

namespace App\Todo\Infrastructure;

use App\Todo\Application\Query\GetTodoById;
use App\Todo\Application\Query\GetTodoByKey;
use App\Todo\Application\Query\ListTodos;
use App\Todo\Application\TodoDto;
use App\Todo\Domain\TodoNotFound;
use Doctrine\DBAL\Connection;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

/**
 * The read side: plain DBAL into TodoDto, always limited to the user's own todos.
 */
final readonly class TodoQueryHandler
{
    private const string SELECT = 'SELECT key, title, description, done FROM todo WHERE user_id = :userId';

    public function __construct(private Connection $connection)
    {
    }

    #[AsMessageHandler(bus: 'query.bus')]
    public function getById(GetTodoById $query): TodoDto
    {
        return $this->fetchOne(self::SELECT.' AND id = :id', ['userId' => $query->userId->toString(), 'id' => $query->id])
            ?? throw new \LogicException(\sprintf('Todo "%s" does not exist.', $query->id));
    }

    #[AsMessageHandler(bus: 'query.bus')]
    public function getByKey(GetTodoByKey $query): TodoDto
    {
        return $this->fetchOne(self::SELECT.' AND key = :key', ['userId' => $query->userId->toString(), 'key' => $query->key])
            ?? throw TodoNotFound::withKey($query->key);
    }

    /**
     * @return list<TodoDto>
     */
    #[AsMessageHandler(bus: 'query.bus')]
    public function list(ListTodos $query): array
    {
        /** @var list<array{key: string, title: string, description: string, done: bool}> $rows */
        $rows = $this->connection->fetchAllAssociative(self::SELECT.' ORDER BY number', ['userId' => $query->userId->toString()]);

        return array_map(TodoDto::fromRow(...), $rows);
    }

    /**
     * @param array<string, string> $params
     */
    private function fetchOne(string $sql, array $params): ?TodoDto
    {
        /** @var array{key: string, title: string, description: string, done: bool}|false $row */
        $row = $this->connection->fetchAssociative($sql, $params);

        return false === $row ? null : TodoDto::fromRow($row);
    }
}
