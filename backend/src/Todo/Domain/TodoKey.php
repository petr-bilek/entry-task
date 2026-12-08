<?php

declare(strict_types=1);

namespace App\Todo\Domain;

/**
 * A todo key: the prefix and the user's todo number padded with zeros, e.g. ZEN00001.
 */
final readonly class TodoKey
{
    /** Any key a valid configuration can produce, so keys made under an older prefix still match. */
    public const string PATTERN = '[A-Z]{1,10}[0-9]{1,9}';

    /**
     * @param int $number the user's todo number, which also orders the list
     */
    private function __construct(public string $value, public int $number)
    {
    }

    /**
     * Takes the configuration as raw env strings: an invalid value fails here, only when a todo is created.
     *
     * @throws \InvalidArgumentException when the prefix or the number of digits is invalid
     * @throws TodoKeyOverflow           when the number needs more digits than configured
     */
    public static function create(string $prefix, string $digits, int $number): self
    {
        if (1 !== preg_match('/^[A-Z]{1,10}$/D', $prefix) || 1 !== preg_match('/^[1-9]$/D', $digits)) {
            throw new \InvalidArgumentException(\sprintf('Invalid todo key configuration: TODO_KEY_PREFIX "%s" must be 1 to 10 letters A-Z and TODO_KEY_DIGITS "%s" a number from 1 to 9.', $prefix, $digits));
        }

        $width = (int) $digits;
        if ($number > 10 ** $width - 1) {
            throw new TodoKeyOverflow(\sprintf('No todo keys are left: %d does not fit in %d digits.', $number, $width));
        }

        return new self($prefix.str_pad((string) $number, $width, '0', \STR_PAD_LEFT), $number);
    }
}
