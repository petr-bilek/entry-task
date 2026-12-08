<?php

declare(strict_types=1);

namespace App\Todo\Domain;

/**
 * A todo that breaks its rules. The API reports them per field before a command is sent (TodoRequest), so this only
 * stops a command that comes another way.
 */
final class InvalidTodo extends \DomainException
{
}
