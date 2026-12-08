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

    public function testSerializedUserHoldsNothingOfThePassword(): void
    {
        $hash = '$2y$13$abcdefghijklmnopqrstuuK2v0r1y8bJm3y5y6x7z8a9b0c1d2e3f';

        $serialized = serialize(new User(UserId::generate(), 'anette', $hash));

        self::assertStringNotContainsString($hash, $serialized);
        self::assertStringNotContainsString(hash('crc32c', $hash), $serialized);
        self::assertStringNotContainsString('password', $serialized);
    }

    public function testUserFromTheSessionEqualsTheUserFromTheDatabase(): void
    {
        $id = UserId::generate();
        $fromDatabase = new User($id, 'Anette', '$2y$13$abcdefghijklmnopqrstuuK2v0r1y8bJm3y5y6x7z8a9b0c1d2e3f');

        $fromSession = unserialize(serialize($fromDatabase));

        self::assertInstanceOf(User::class, $fromSession);
        self::assertSame($id->toString(), $fromSession->getUserIdentifier());
        self::assertTrue($fromSession->isEqualTo($fromDatabase));
        self::assertFalse($fromSession->isEqualTo(new User(UserId::generate(), 'Anette', 'hash')));
    }

    public function testUsernamePatternRejectsTrailingNewline(): void
    {
        self::assertSame(1, preg_match(User::USERNAME_PATTERN, 'anette'));
        self::assertSame(0, preg_match(User::USERNAME_PATTERN, "anette\n"));
    }
}
