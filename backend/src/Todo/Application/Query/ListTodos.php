<?php

declare(strict_types=1);

namespace App\Todo\Application\Query;

use App\Shared\Application\Query;
use App\Shared\Domain\UserId;
use App\Todo\Application\TodoDto;

/**
 * Ordered by id, the order of creation (UUID v7). Concurrent creations may order differently than their keys (D26).
 *
 * @implements Query<list<TodoDto>>
 */
final readonly class ListTodos implements Query
{
    public function __construct(public UserId $userId)
    {
    }
}
