<?php

declare(strict_types=1);

namespace App\Todo\Application;

/**
 * The Todo of the API; public properties are the JSON body.
 */
final readonly class TodoDto
{
    public function __construct(public string $key, public string $title, public string $description, public bool $done)
    {
    }

    /**
     * @param array{key: string, title: string, description: string, done: bool} $row
     */
    public static function fromRow(array $row): self
    {
        return new self($row['key'], $row['title'], $row['description'], $row['done']);
    }
}
