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

    #[ORM\Column(length: 255)]
    private string $title;

    #[ORM\Column(type: Types::TEXT)]
    private string $description;

    #[ORM\Column]
    private bool $done = false;

    #[ORM\Column(type: Types::DATETIMETZ_IMMUTABLE)]
    private \DateTimeImmutable $createdAt;

    public function __construct(string $id, User $user, TodoKey $key, string $title, string $description)
    {
        $this->id = Uuid::fromString($id);
        $this->user = $user;
        $this->key = $key->value;
        $this->number = $key->number;
        $this->title = $title;
        $this->description = $description;
        $this->createdAt = new \DateTimeImmutable();
    }

    public function update(string $title, string $description): void
    {
        $this->title = $title;
        $this->description = $description;
    }

    public function setDone(bool $done): void
    {
        $this->done = $done;
    }
}
