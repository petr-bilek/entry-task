<?php

declare(strict_types=1);

namespace App\User\Application;

/**
 * The User of the API; public properties are the JSON body.
 */
final readonly class UserView
{
    public function __construct(
        public string $id,
        public string $username,
    ) {
    }

    /**
     * @param array<string, mixed> $row
     */
    public static function fromRow(array $row): self
    {
        \assert(\is_string($row['id']) && \is_string($row['username']));

        return new self($row['id'], $row['username']);
    }
}
