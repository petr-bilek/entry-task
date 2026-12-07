<?php

declare(strict_types=1);

namespace App\User\Domain;

use App\Shared\Domain\UserId;

interface UserRepository
{
    /** Persists only; the command bus flushes after the handler. */
    public function add(User $user): void;

    public function get(UserId $id): User;
}
