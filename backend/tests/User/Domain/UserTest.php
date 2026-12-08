<?php

declare(strict_types=1);

namespace App\Tests\User\Domain;

use App\Shared\Domain\UserId;
use App\User\Domain\User;
use PHPUnit\Framework\TestCase;

final class UserTest extends TestCase
{
    public function testCanonicalUsernameIgnoresLetterCase(): void
    {
        self::assertSame('anette.b_1-x', User::canonicalize('AnEtte.B_1-X'));
        self::assertSame(User::canonicalize('ANETTE'), User::canonicalize('anette'));
    }

    public function testSerializedUserHoldsNoPasswordHash(): void
    {
        $hash = '$2y$13$abcdefghijklmnopqrstuuK2v0r1y8bJm3y5y6x7z8a9b0c1d2e3f';

        $serialized = serialize(new User(UserId::generate(), 'anette', $hash));

        self::assertStringNotContainsString($hash, $serialized);
        self::assertStringContainsString(hash('crc32c', $hash), $serialized);
    }

    public function testUnserializedUserIsTheSameUserWithTheChecksum(): void
    {
        $id = UserId::generate();
        $hash = '$2y$13$abcdefghijklmnopqrstuuK2v0r1y8bJm3y5y6x7z8a9b0c1d2e3f';

        $user = unserialize(serialize(new User($id, 'Anette', $hash)));

        self::assertInstanceOf(User::class, $user);
        self::assertSame($id->toString(), $user->getUserIdentifier());
        // Symfony compares this with the CRC32C of the hash it loads from the database.
        self::assertSame(hash('crc32c', $hash), $user->getPassword());
    }

    public function testUsernamePatternRejectsTrailingNewline(): void
    {
        self::assertSame(1, preg_match(User::USERNAME_PATTERN, 'anette'));
        self::assertSame(0, preg_match(User::USERNAME_PATTERN, "anette\n"));
    }
}
