<?php

declare(strict_types=1);

namespace App\Shared\Domain;

use Symfony\Component\Uid\Uuid;

/**
 * Identifies a user across module boundaries: commands, queries, DTOs and controllers carry only UserId.
 * Inside writes, the Todo entity has a one-way relation to the User entity.
 */
final readonly class UserId
{
    public function __construct(public Uuid $value)
    {
    }

    public static function generate(): self
    {
        return new self(Uuid::v7());
    }

    public static function fromString(string $id): self
    {
        return new self(Uuid::fromString($id));
    }

    public function toString(): string
    {
        return $this->value->toRfc4122();
    }
}
