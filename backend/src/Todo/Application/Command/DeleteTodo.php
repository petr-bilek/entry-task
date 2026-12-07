<?php

declare(strict_types=1);

namespace App\Todo\Application\Command;

use App\Shared\Domain\UserId;

final readonly class DeleteTodo
{
    public function __construct(public UserId $userId, public string $key)
    {
    }
}
