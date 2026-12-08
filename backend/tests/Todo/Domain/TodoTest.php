<?php

declare(strict_types=1);

namespace App\Tests\Todo\Domain;

use App\Shared\Domain\UserId;
use App\Todo\Domain\InvalidTodo;
use App\Todo\Domain\Todo;
use App\Todo\Domain\TodoKey;
use App\User\Domain\User;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Uid\Uuid;

final class TodoTest extends TestCase
{
    public function testAcceptsTitleAndDescriptionUpToTheirLimits(): void
    {
        $this->expectNotToPerformAssertions();

        // Characters, not bytes: ž takes two bytes.
        $todo = $this->todo(str_repeat('ž', Todo::TITLE_MAX_LENGTH), str_repeat('ž', Todo::DESCRIPTION_MAX_LENGTH));
        $todo->update('A', '');
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function invalid(): iterable
    {
        yield 'empty title' => ['', ''];
        yield 'blank title' => [" \t ", ''];
        yield 'long title' => [str_repeat('a', Todo::TITLE_MAX_LENGTH + 1), ''];
        yield 'long description' => ['A', str_repeat('a', Todo::DESCRIPTION_MAX_LENGTH + 1)];
        yield 'NUL in title' => ["A\0B", ''];
        yield 'NUL in description' => ['A', "B\0C"];
    }

    #[DataProvider('invalid')]
    public function testRejectsAnInvalidNewTodo(string $title, string $description): void
    {
        $this->expectException(InvalidTodo::class);

        $this->todo($title, $description);
    }

    #[DataProvider('invalid')]
    public function testRejectsAnInvalidUpdate(string $title, string $description): void
    {
        $todo = $this->todo('Task', '');

        $this->expectException(InvalidTodo::class);

        $todo->update($title, $description);
    }

    private function todo(string $title, string $description): Todo
    {
        $owner = new User(UserId::generate(), 'anette', 'hash');

        return new Todo(Uuid::v7()->toRfc4122(), $owner, TodoKey::create('ZEN', '5', 1), $title, $description);
    }
}
