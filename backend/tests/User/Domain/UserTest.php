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
}
