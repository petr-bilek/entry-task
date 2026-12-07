<?php

declare(strict_types=1);

namespace App\Todo\Application\Query;

use App\Shared\Application\Query;
use App\Shared\Domain\UserId;
use App\Todo\Application\TodoDto;

/**
 * @implements Query<TodoDto>
 */
final readonly class GetTodoByKey implements Query
{
    public function __construct(public UserId $userId, public string $key)
    {
    }
}
