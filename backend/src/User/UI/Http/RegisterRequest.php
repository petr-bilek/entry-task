<?php

declare(strict_types=1);

namespace App\User\UI\Http;

use App\User\Domain\User;
use OpenApi\Attributes as OA;
use Symfony\Component\Validator\Constraints as Assert;

final readonly class RegisterRequest
{
    #[OA\Property(description: 'Leading and trailing whitespace is trimmed before validation.')]
    #[Assert\Length(min: 3, max: 50)]
    // htmlPattern is the pattern in OpenAPI: Symfony cannot convert \z on its own.
    #[Assert\Regex(
        pattern: User::USERNAME_PATTERN,
        message: 'Use only letters a–z without accents, digits, dots, underscores and hyphens.',
        htmlPattern: '^[A-Za-z0-9._-]*$',
    )]
    public string $username;

    // The password hasher limits bytes, not characters.
    #[OA\Property(description: 'At most 4096 bytes in UTF-8, not characters; kept as typed, not trimmed.')]
    #[Assert\Length(min: 8)]
    #[Assert\Length(max: 4096, countUnit: Assert\Length::COUNT_BYTES)]
    public string $password;

    // Own message: the default one would echo the password.
    #[OA\Property(description: 'The password typed again; must be identical to password.')]
    #[Assert\IdenticalTo(propertyPath: 'password', message: 'The passwords do not match.')]
    public string $passwordConfirmation;

    public function __construct(string $username, string $password, string $passwordConfirmation)
    {
        // Trimmed here because the validator runs right after deserialization; the password is kept as typed.
        $this->username = trim($username);
        $this->password = $password;
        $this->passwordConfirmation = $passwordConfirmation;
    }
}
