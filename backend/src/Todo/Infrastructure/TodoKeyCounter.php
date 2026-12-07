<?php

declare(strict_types=1);

namespace App\Todo\Infrastructure;

use App\User\Domain\User;
use Doctrine\ORM\Mapping as ORM;

/**
 * Mapped only so that the migrations diff knows the table; DoctrineTodoRepository::nextKey() reads and writes it
 * through DBAL (row lock and ON CONFLICT).
 */
#[ORM\Entity]
class TodoKeyCounter
{
    #[ORM\Id]
    #[ORM\OneToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private User $user;

    /** The last number given out; it never goes down, so keys of deleted todos are not reused. */
    #[ORM\Column]
    private int $lastNumber;

    public function __construct(User $user, int $lastNumber)
    {
        $this->user = $user;
        $this->lastNumber = $lastNumber;
    }
}
