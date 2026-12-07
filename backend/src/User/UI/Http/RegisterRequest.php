<?php

declare(strict_types=1);

namespace App\User\UI\Http;

use App\User\Domain\User;
use Symfony\Component\Validator\Constraints as Assert;

final readonly class RegisterRequest
{
    #[Assert\Length(min: 3, max: 50)]
    // htmlPattern is the pattern in OpenAPI: Symfony cannot convert \z on its own.
    #[Assert\Regex(
        pattern: User::USERNAME_PATTERN,
        message: 'Use only letters, digits, dots, underscores and hyphens.',
        htmlPattern: '^[A-Za-z0-9._-]*$',
    )]
    public string $username;

    // The password hasher limits bytes, not characters.
    #[Assert\Length(min: 8)]
    #[Assert\Length(max: 4096, countUnit: Assert\Length::COUNT_BYTES)]
    public string $password;

    public function __construct(string $username, string $password)
    {
        // Trimmed here because the validator runs right after deserialization; the password is kept as typed.
        $this->username = trim($username);
        $this->password = $password;
    }
}
