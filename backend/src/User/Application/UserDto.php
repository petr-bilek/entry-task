<?php

declare(strict_types=1);

namespace App\User\Application;

use OpenApi\Attributes as OA;

/**
 * The User of the API; public properties are the JSON body.
 */
final readonly class UserDto
{
    public function __construct(
        #[OA\Property(format: 'uuid')]
        public string $id,
        public string $username,
    ) {
    }

    /**
     * @param array{id: string, username: string} $row
     */
    public static function fromRow(array $row): self
    {
        return new self($row['id'], $row['username']);
    }
}
