<?php

declare(strict_types=1);

namespace App\User\Domain;

interface UserRepository
{
    /** Persists only; the command bus flushes after the handler. */
    public function add(User $user): void;
}
