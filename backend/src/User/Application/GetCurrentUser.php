<?php

declare(strict_types=1);

namespace App\User\Application;

use App\Shared\Application\Query;
use App\Shared\Domain\UserId;

/**
 * @implements Query<UserDto>
 */
final readonly class GetCurrentUser implements Query
{
    public function __construct(public UserId $userId)
    {
    }
}
