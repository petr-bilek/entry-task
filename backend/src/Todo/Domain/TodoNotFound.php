<?php

declare(strict_types=1);

namespace App\Todo\Domain;

/**
 * Also for another user's key: it must not reveal that the key exists (plan-zentask D14).
 */
final class TodoNotFound extends \DomainException
{
    public static function withKey(string $key): self
    {
        return new self(\sprintf('Todo "%s" was not found.', $key));
    }
}
