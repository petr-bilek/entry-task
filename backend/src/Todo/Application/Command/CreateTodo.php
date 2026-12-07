<?php

declare(strict_types=1);

namespace App\Todo\Application\Command;

use App\Shared\Domain\UserId;

/**
 * The id comes from the controller, which then reads the todo by it; the key is made by the handler.
 */
final readonly class CreateTodo
{
    public function __construct(public string $id, public UserId $userId, public string $title, public string $description)
    {
    }
}
