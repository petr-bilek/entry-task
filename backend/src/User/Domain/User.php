<?php

declare(strict_types=1);

namespace App\User\Domain;

use App\Shared\Domain\UserId;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Security\Core\User\EquatableInterface;
use Symfony\Component\Security\Core\User\PasswordAuthenticatedUserInterface;
use Symfony\Component\Security\Core\User\UserInterface;
use Symfony\Component\Uid\Uuid;

/**
 * Write side only: responses carry UserDto, controllers get UserId.
 */
#[ORM\Entity]
#[ORM\Table(name: 'app_user')]
class User implements UserInterface, PasswordAuthenticatedUserInterface, EquatableInterface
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
     * A side effect of logging in through the session: on every request that needs the user, the firewall loads it again
     * from the database (UserProvider::refreshUser(), one query by id) and then calls this to compare it with the copy
     * from the session. The same id is the same user. The password is not compared, so the session does not need it.
     *
     * There is no password change yet; when there is one, compare something here that the change alters, so that it
     * logs out the user's other sessions.
     */
    public function isEqualTo(UserInterface $user): bool
    {
        return $user instanceof self && $this->id->equals($user->id);
    }

    /**
     * What the session keeps of the user: no password, not even a checksum of it (see isEqualTo()).
     *
     * @return array{id: string, username: string, usernameCanonical: string}
     */
    public function __serialize(): array
    {
        return [
            'id' => $this->id->toRfc4122(),
            'username' => $this->username,
            'usernameCanonical' => $this->usernameCanonical,
        ];
    }

    /**
     * The password stays empty: this copy is only compared by isEqualTo(), the request then uses the user just loaded.
     *
     * @param array{id: string, username: string, usernameCanonical: string} $data
     */
    public function __unserialize(array $data): void
    {
        $this->id = Uuid::fromString($data['id']);
        $this->username = $data['username'];
        $this->usernameCanonical = $data['usernameCanonical'];
        $this->password = '';
    }

    #[\Deprecated]
    public function eraseCredentials(): void
    {
    }
}
