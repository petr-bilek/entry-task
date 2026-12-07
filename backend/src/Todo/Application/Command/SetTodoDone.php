<?php

declare(strict_types=1);

namespace App\Todo\Application\Command;

use App\Shared\Domain\UserId;

/**
 * Complete or incomplete; setting the state the todo already has is not an error.
 */
final readonly class SetTodoDone
{
    public function __construct(public UserId $userId, public string $key, public bool $done)
    {
    }
}
