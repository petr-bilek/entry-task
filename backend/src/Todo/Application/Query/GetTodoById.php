<?php

declare(strict_types=1);

namespace App\Todo\Application\Query;

use App\Shared\Application\Query;
use App\Shared\Domain\UserId;
use App\Todo\Application\TodoDto;

/**
 * Reads the todo the controller has just created: the controller knows its id, the key is made by the handler.
 *
 * @implements Query<TodoDto>
 */
final readonly class GetTodoById implements Query
{
    public function __construct(public UserId $userId, public string $id)
    {
    }
}
