<?php

declare(strict_types=1);

namespace App\Tests\Todo\Domain;

use App\Todo\Domain\TodoKey;
use App\Todo\Domain\TodoKeyOverflow;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class TodoKeyTest extends TestCase
{
    /**
     * @return iterable<string, array{string, string, int, string}>
     */
    public static function keys(): iterable
    {
        yield 'first' => ['ZEN', '5', 1, 'ZEN00001'];
        yield 'last of 5 digits' => ['ZEN', '5', 99999, 'ZEN99999'];
        yield 'one digit' => ['ZEN', '1', 9, 'ZEN9'];
        yield 'longest' => ['ABCDEFGHIJ', '9', 1, 'ABCDEFGHIJ000000001'];
    }

    #[DataProvider('keys')]
    public function testBuildsKey(string $prefix, string $digits, int $number, string $key): void
    {
        $todoKey = TodoKey::create($prefix, $digits, $number);

        self::assertSame($key, $todoKey->value);
        self::assertSame($number, $todoKey->number);
        self::assertMatchesRegularExpression('/^'.TodoKey::PATTERN.'$/', $todoKey->value);
    }

    /**
     * @return iterable<string, array{string, int}>
     */
    public static function overflows(): iterable
    {
        yield '5 digits' => ['5', 100000];
        yield '1 digit' => ['1', 10];
    }

    #[DataProvider('overflows')]
    public function testNumberThatDoesNotFitOverflows(string $digits, int $number): void
    {
        $this->expectException(TodoKeyOverflow::class);

        TodoKey::create('ZEN', $digits, $number);
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function invalidConfigurations(): iterable
    {
        yield 'lower-case prefix' => ['zen', '5'];
        yield 'empty prefix' => ['', '5'];
        yield '11-letter prefix' => ['ABCDEFGHIJK', '5'];
        yield 'prefix with a trailing newline' => ["ZEN\n", '5'];
        yield '0 digits' => ['ZEN', '0'];
        yield '10 digits' => ['ZEN', '10'];
        yield 'digits not a number' => ['ZEN', 'five'];
    }

    #[DataProvider('invalidConfigurations')]
    public function testInvalidConfigurationIsRejected(string $prefix, string $digits): void
    {
        $this->expectException(\InvalidArgumentException::class);

        TodoKey::create($prefix, $digits, 1);
    }
}
