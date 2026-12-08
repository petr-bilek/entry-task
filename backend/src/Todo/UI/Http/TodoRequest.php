<?php

declare(strict_types=1);

namespace App\Todo\UI\Http;

use App\Todo\Domain\Todo;
use OpenApi\Attributes as OA;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * The body of creating and updating a todo. Todo checks the same rules again; here each broken rule is reported with
 * its field.
 */
final readonly class TodoRequest
{
    // PostgreSQL text cannot hold NUL: the driver would cut the value there and save the rest.
    private const string NO_NUL = '/^[^\x00]*\z/';
    // The same rule in OpenAPI: Symfony cannot convert \z on its own.
    private const string NO_NUL_SCHEMA = '^[^\x00]*$';

    #[OA\Property(description: 'Leading and trailing whitespace is trimmed before validation.')]
    #[Assert\NotBlank]
    #[Assert\Length(max: Todo::TITLE_MAX_LENGTH)]
    #[Assert\Regex(self::NO_NUL, htmlPattern: self::NO_NUL_SCHEMA)]
    public string $title;

    #[OA\Property(description: 'Leading and trailing whitespace is trimmed before validation; null or missing means empty.')]
    #[Assert\Length(max: Todo::DESCRIPTION_MAX_LENGTH)]
    #[Assert\Regex(self::NO_NUL, htmlPattern: self::NO_NUL_SCHEMA)]
    public string $description;

    public function __construct(string $title, ?string $description = null)
    {
        // Trimmed here because the validator runs right after deserialization; a missing or null description is empty.
        $this->title = mb_trim($title);
        $this->description = mb_trim($description ?? '');
    }
}
