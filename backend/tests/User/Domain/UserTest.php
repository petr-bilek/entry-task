<?php

declare(strict_types=1);

namespace App\Tests\User\Domain;

use App\User\Domain\User;
use PHPUnit\Framework\TestCase;

final class UserTest extends TestCase
{
    public function testCanonicalUsernameIgnoresLetterCase(): void
    {
        self::assertSame('anette.b_1-x', User::canonicalize('AnEtte.B_1-X'));
        self::assertSame(User::canonicalize('ANETTE'), User::canonicalize('anette'));
    }

    public function testUsernamePatternRejectsTrailingNewline(): void
    {
        self::assertSame(1, preg_match(User::USERNAME_PATTERN, 'anette'));
        self::assertSame(0, preg_match(User::USERNAME_PATTERN, "anette\n"));
    }
}
