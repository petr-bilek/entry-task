<?php

declare(strict_types=1);

namespace App\User\Domain;

use App\Shared\Domain\UserId;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Security\Core\User\PasswordAuthenticatedUserInterface;
use Symfony\Component\Security\Core\User\UserInterface;
use Symfony\Component\Uid\Uuid;

/**
 * Write side only: responses carry UserDto, controllers get UserId.
 */
#[ORM\Entity]
#[ORM\Table(name: 'app_user')]
class User implements UserInterface, PasswordAuthenticatedUserInterface
{
    /** Letters, digits, dots, underscores and hyphens; the length is checked separately. */
    public const string USERNAME_PATTERN = '/^[A-Za-z0-9._-]*\z/';

    #[ORM\Id]
    #[ORM\Column(type: 'uuid')]
    private Uuid $id;

    /** As the user typed it, for display. */
    #[ORM\Column(length: 50)]
    private string $username;

    /** Lower-cased, for lookup and uniqueness regardless of letter case. */
    #[ORM\Column(length: 50, unique: true)]
    private string $usernameCanonical;

    #[ORM\Column(length: 255)]
    private string $password;

    public function __construct(UserId $id, string $username, string $passwordHash)
    {
        $this->id = $id->value;
        $this->username = $username;
        $this->usernameCanonical = self::canonicalize($username);
        $this->password = $passwordHash;
    }

    public static function canonicalize(string $username): string
    {
        return mb_strtolower($username);
    }

    /**
     * The id, not the username: it never changes and gives UserId without loading the entity.
     */
    public function getUserIdentifier(): string
    {
        return $this->id->toRfc4122();
    }

    public function getRoles(): array
    {
        return ['ROLE_USER'];
    }

    public function getPassword(): string
    {
        return $this->password;
    }

    /**
     * The session keeps only a CRC32C of the hash: enough for Symfony to log the user out after a password change,
     * useless for cracking the password from a session file.
     *
     * @return array<mixed>
     */
    public function __serialize(): array
    {
        $data = (array) $this;
        $data["\0".self::class."\0password"] = hash('crc32c', $this->password);

        return $data;
    }

    #[\Deprecated]
    public function eraseCredentials(): void
    {
    }
}
