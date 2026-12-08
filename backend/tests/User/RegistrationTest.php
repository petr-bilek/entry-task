<?php

declare(strict_types=1);

namespace App\Tests\User;

use App\Tests\ApiTestCase;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\Uid\Uuid;

final class RegistrationTest extends ApiTestCase
{
    public function testRegistersWithTrimmedUsernameAndLogsIn(): void
    {
        $response = $this->register(' Anette ');

        self::assertSame(201, $response->getStatusCode());
        $user = $this->body();
        self::assertSame(['id', 'username'], array_keys($user));
        \assert(\is_string($user['id']));
        self::assertTrue(Uuid::isValid($user['id']));
        self::assertSame('Anette', $user['username']);

        $cookies = $response->headers->getCookies();
        self::assertCount(1, $cookies);
        self::assertSame($_SERVER['SESSION_NAME'], $cookies[0]->getName());
        self::assertTrue($cookies[0]->isHttpOnly());
        self::assertSame('lax', $cookies[0]->getSameSite());

        $this->client->request('GET', '/api/me');
        self::assertResponseIsSuccessful();
        self::assertSame($user, $this->body());
    }

    /**
     * @return iterable<string, array{string, int}>
     */
    public static function usernames(): iterable
    {
        yield 'too short' => ['ab', 422];
        yield '50 characters' => [str_repeat('a', 50), 201];
        yield '51 characters' => [str_repeat('a', 51), 422];
        yield 'dot, underscore, hyphen, digit' => ['a.b_c-1', 201];
        yield 'space inside' => ['ab c', 422];
        yield 'diacritics' => ['Žluť', 422];
    }

    #[DataProvider('usernames')]
    public function testUsernameRules(string $username, int $status): void
    {
        $this->register($username);

        if (201 === $status) {
            self::assertResponseStatusCodeSame(201);

            return;
        }
        self::assertSame(['username'], $this->violationPaths());
    }

    public function testUsernameCharacterRuleHasOwnMessage(): void
    {
        // Diacritics: the message has to say that only a–z counts as a letter.
        $this->register('Žluť');

        self::assertSame(['username'], $this->violationPaths());
        $violations = $this->body()['violations'];
        \assert(\is_array($violations) && \is_array($violations[0]));
        self::assertSame('Use only letters a–z without accents, digits, dots, underscores and hyphens.', $violations[0]['title']);
    }

    public function testRegistrationRenewsSessionId(): void
    {
        // The browser still holds the cookie of an earlier session (session fixation).
        $previousSessionId = $this->register('Brenda')->headers->getCookies()[0]->getValue();

        $response = $this->register('Anette');

        self::assertSame(201, $response->getStatusCode());
        $cookies = $response->headers->getCookies();
        self::assertCount(1, $cookies);
        self::assertNotSame($previousSessionId, $cookies[0]->getValue());
        $this->client->request('GET', '/api/me');
        self::assertSame('Anette', $this->body()['username']);
    }

    public function testTakenUsernameRegardlessOfCase(): void
    {
        $this->register('Anette');
        $this->register('anette');

        $this->assertProblem(409);
    }

    /**
     * @return iterable<string, array{string, int}>
     */
    public static function passwords(): iterable
    {
        yield '7 characters' => ['passwor', 422];
        yield '8 characters' => ['password', 201];
        // € takes 3 bytes in UTF-8: the limit is 4096 bytes, not characters.
        yield '4096 bytes' => [str_repeat('€', 1365).'a', 201];
        yield '4097 bytes' => [str_repeat('€', 1365).'ab', 422];
    }

    #[DataProvider('passwords')]
    public function testPasswordRules(string $password, int $status): void
    {
        $this->register('Anette', $password);

        if (201 === $status) {
            self::assertResponseStatusCodeSame(201);

            return;
        }
        self::assertSame(['password'], $this->violationPaths());
    }

    public function testValidationProblemDoesNotEchoThePassword(): void
    {
        $this->register('Anette', 'Secret7');

        self::assertSame(['password'], $this->violationPaths());
        self::assertStringNotContainsString('Secret7', (string) $this->client->getResponse()->getContent());
        $violations = $this->body()['violations'];
        \assert(\is_array($violations) && \is_array($violations[0]));
        self::assertSame(['propertyPath', 'title'], array_keys($violations[0]));
    }

    public function testConfirmationMustMatchAndDoesNotEchoEitherPassword(): void
    {
        $this->register('Anette', 'Secret-one', 'Secret-two');

        self::assertSame(['passwordConfirmation'], $this->violationPaths());
        $content = (string) $this->client->getResponse()->getContent();
        self::assertStringNotContainsString('Secret-one', $content);
        self::assertStringNotContainsString('Secret-two', $content);
        $violations = $this->body()['violations'];
        \assert(\is_array($violations) && \is_array($violations[0]));
        self::assertSame('The passwords do not match.', $violations[0]['title']);
    }

    public function testConfirmationIsComparedAsTyped(): void
    {
        $this->register('Anette', 'password1', 'password1 ');

        self::assertSame(['passwordConfirmation'], $this->violationPaths());
    }

    public function testMissingFieldsAndWrongTypes(): void
    {
        $this->sendJson('POST', '/api/auth/register', new \stdClass());
        self::assertEqualsCanonicalizing(['username', 'password', 'passwordConfirmation'], $this->violationPaths());

        $this->sendJson('POST', '/api/auth/register', ['username' => 5, 'password' => 'password1', 'passwordConfirmation' => 'password1']);
        self::assertSame(['username'], $this->violationPaths());

        $this->sendJson('POST', '/api/auth/register', ['username' => 'Anette', 'password' => 'password1']);
        self::assertSame(['passwordConfirmation'], $this->violationPaths());
    }

    public function testUnreadableJson(): void
    {
        $this->sendJson('POST', '/api/auth/register', '{"username":');

        $this->assertProblem(400);
    }
}
