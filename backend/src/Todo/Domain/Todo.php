<?php

declare(strict_types=1);

namespace App\Todo\Domain;

use App\User\Domain\User;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * Write side only: responses carry TodoDto. The owner is a one-way relation, User does not know its todos.
 */
#[ORM\Entity]
#[ORM\UniqueConstraint(columns: ['user_id', 'key'])]
// Also the index of the list, which is ordered by number.
#[ORM\UniqueConstraint(columns: ['user_id', 'number'])]
class Todo
{
    /** Characters, like mb_strlen() and the validator count them. */
    public const int TITLE_MAX_LENGTH = 255;
    public const int DESCRIPTION_MAX_LENGTH = 10000;

    #[ORM\Id]
    #[ORM\Column(type: 'uuid')]
    private Uuid $id;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private User $user;

    #[ORM\Column(length: 32)]
    private string $key;

    /** The number in the key, taken from the user's counter under its lock, so it is the order of creation. */
    #[ORM\Column]
    private int $number;

    #[ORM\Column(length: self::TITLE_MAX_LENGTH)]
    private string $title;

    #[ORM\Column(type: Types::TEXT)]
    private string $description;

    #[ORM\Column]
    private bool $done = false;

    #[ORM\Column(type: Types::DATETIMETZ_IMMUTABLE)]
    private \DateTimeImmutable $createdAt;

    /**
     * @throws InvalidTodo
     */
    public function __construct(string $id, User $user, TodoKey $key, string $title, string $description)
    {
        self::check($title, $description);
        $this->id = Uuid::fromString($id);
        $this->user = $user;
        $this->key = $key->value;
        $this->number = $key->number;
        $this->title = $title;
        $this->description = $description;
        $this->createdAt = new \DateTimeImmutable();
    }

    /**
     * @throws InvalidTodo
     */
    public function update(string $title, string $description): void
    {
        self::check($title, $description);
        $this->title = $title;
        $this->description = $description;
    }

    public function setDone(bool $done): void
    {
        $this->done = $done;
    }

    /**
     * @throws InvalidTodo
     */
    private static function check(string $title, string $description): void
    {
        if ('' === mb_trim($title)) {
            throw new InvalidTodo('The title must not be blank.');
        }
        if (mb_strlen($title) > self::TITLE_MAX_LENGTH) {
            throw new InvalidTodo(\sprintf('The title may have at most %d characters.', self::TITLE_MAX_LENGTH));
        }
        if (mb_strlen($description) > self::DESCRIPTION_MAX_LENGTH) {
            throw new InvalidTodo(\sprintf('The description may have at most %d characters.', self::DESCRIPTION_MAX_LENGTH));
        }
        // PostgreSQL text cannot hold NUL: the driver would cut the value there and save the rest.
        if (str_contains($title, "\0")) {
            throw new InvalidTodo('The title must not contain a NUL character.');
        }
        if (str_contains($description, "\0")) {
            throw new InvalidTodo('The description must not contain a NUL character.');
        }
    }
}
