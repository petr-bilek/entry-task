<?php

declare(strict_types=1);

namespace App\Todo\Application\Query;

use App\Shared\Application\Query;
use App\Shared\Domain\UserId;
use App\Todo\Application\TodoDto;

/**
 * Ordered by the number in the key, which the user's counter hands out under a lock: the order of creation, also
 * when two creations run at the same time.
 *
 * @implements Query<list<TodoDto>>
 */
final readonly class ListTodos implements Query
{
    public function __construct(public UserId $userId)
    {
    }
}
