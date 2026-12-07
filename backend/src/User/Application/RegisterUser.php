<?php

declare(strict_types=1);

namespace App\User\Application;

use App\Shared\Domain\UserId;

final readonly class RegisterUser
{
    public function __construct(
        public UserId $userId,
        public string $username,
        public string $password,
    ) {
    }
}
