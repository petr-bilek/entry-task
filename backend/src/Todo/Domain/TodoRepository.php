<?php

declare(strict_types=1);

namespace App\Todo\Domain;

use App\Shared\Domain\UserId;
use App\User\Domain\User;

interface TodoRepository
{
    /**
     * Takes the user's next number under a row lock held until the command's transaction ends.
     *
     * @throws TodoKeyOverflow
     */
    public function nextKey(UserId $userId): TodoKey;

    /** The owner of a new todo, as a reference that is not loaded from the database. */
    public function owner(UserId $userId): User;

    /** Persists only; the command bus flushes after the handler. */
    public function add(Todo $todo): void;

    /**
     * @throws TodoNotFound also when the key belongs to another user
     */
    public function get(UserId $userId, string $key): Todo;

    public function remove(Todo $todo): void;
}
