<?php

declare(strict_types=1);

namespace App\User\Infrastructure;

use App\User\Application\GetCurrentUser;
use App\User\Application\UserDto;
use Doctrine\DBAL\Connection;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler(bus: 'query.bus')]
final readonly class GetCurrentUserHandler
{
    public function __construct(private Connection $connection)
    {
    }

    public function __invoke(GetCurrentUser $query): UserDto
    {
        /** @var array{id: string, username: string}|false $row */
        $row = $this->connection->fetchAssociative(
            'SELECT id, username FROM app_user WHERE id = :id',
            ['id' => $query->userId->toString()],
        );
        if (false === $row) {
            throw new \LogicException(\sprintf('User "%s" does not exist.', $query->userId->toString()));
        }

        return UserDto::fromRow($row);
    }
}
