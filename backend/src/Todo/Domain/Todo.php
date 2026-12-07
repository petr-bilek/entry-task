<?php

declare(strict_types=1);

namespace App\Todo\Domain;

use App\User\Domain\User;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * Write side only: responses carry TodoDto. The owner is a one-way relation, User does not know its todos (D25).
 */
#[ORM\Entity]
#[ORM\UniqueConstraint(columns: ['user_id', 'key'])]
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
