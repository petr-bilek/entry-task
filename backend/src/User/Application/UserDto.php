<?php

declare(strict_types=1);

namespace App\User\Application;

/**
 * The User of the API; public properties are the JSON body.
 */
final readonly class UserDto
{
    public function __construct(public string $id, public string $username)
    {
    }

    /**
     * @param array{id: string, username: string} $row
     */
    public static function fromRow(array $row): self
    {
        return new self($row['id'], $row['username']);
    }
}
