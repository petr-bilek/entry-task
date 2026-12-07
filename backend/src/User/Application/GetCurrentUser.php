<?php

declare(strict_types=1);

namespace App\User\Application;

use App\Shared\Domain\UserId;

/**
 * Answered with UserView.
 */
final readonly class GetCurrentUser
{
    public function __construct(public UserId $userId)
    {
    }
}
