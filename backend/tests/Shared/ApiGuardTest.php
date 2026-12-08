<?php

declare(strict_types=1);

namespace App\Tests\Shared;

use App\Tests\ApiTestCase;
use PHPUnit\Framework\Attributes\DataProvider;

/**
 * Origin and body format checks, and errors as Problem across /api.
 */
final class ApiGuardTest extends ApiTestCase
{
    public function testForeignOriginCannotWrite(): void
    {
        $this->register('Anette');

        $this->sendJson('POST', '/api/auth/login', ['username' => 'Anette', 'password' => 'password1'], ['HTTP_ORIGIN' => 'http://evil.example']);

        $this->assertProblem(403);
        $detail = $this->body()['detail'];
        \assert(\is_string($detail));
        self::assertStringContainsString('http://evil.example', $detail);
        self::assertStringContainsString('http://localhost', $detail);
    }

    public function testOwnOriginAndNoOriginCanWrite(): void
    {
        $this->sendJson('POST', '/api/auth/register', ['username' => 'Anette', 'password' => 'password1', 'passwordConfirmation' => 'password1'], ['HTTP_ORIGIN' => 'http://localhost']);
        self::assertResponseStatusCodeSame(201);

        $this->client->restart();
        $this->register('Brenda');
        self::assertResponseStatusCodeSame(201);
    }

    public function testForeignOriginCanRead(): void
    {
        $this->register('Anette');

        $this->client->request('GET', '/api/me', server: ['HTTP_ORIGIN' => 'http://evil.example']);

        self::assertResponseStatusCodeSame(200);
    }

    public function testEncodedPathDoesNotSkipTheChecks(): void
    {
        $this->register('Anette');
        $credentials = ['username' => 'Anette', 'password' => 'password1'];

        // The router decodes %61 to "a", so this is the login route.
        $this->sendJson('POST', '/%61pi/auth/login', $credentials, ['HTTP_ORIGIN' => 'http://evil.example']);
        $this->assertProblem(403);

        $this->sendJson('POST', '/%61pi/auth/login', $credentials, ['CONTENT_TYPE' => 'text/plain']);
        $this->assertProblem(415);
    }

    public function testUntrustedHostIsRejected(): void
    {
        // DNS rebinding: the attacker's name resolves to 127.0.0.1, so Origin and Host match each other.
        $server = ['HTTP_HOST' => 'attacker.example', 'HTTP_ORIGIN' => 'http://attacker.example'];
        $this->sendJson('POST', '/api/auth/register', ['username' => 'Anette', 'password' => 'password1'], $server);

        $this->assertProblem(400);

        $this->client->restart();
        $this->register('Anette');
        self::assertResponseStatusCodeSame(201);
    }

    public function testLoopbackIpHostIsTrusted(): void
    {
        $this->client->request('GET', '/api/me', server: ['HTTP_HOST' => '127.0.0.1']);

        $this->assertProblem(401);
    }

    public function testBodyMustBeJson(): void
    {
        $body = '{"username":"Anette","password":"password1","passwordConfirmation":"password1"}';

        $this->sendJson('POST', '/api/auth/register', $body, ['CONTENT_TYPE' => 'text/plain']);
        $this->assertProblem(415);

        $this->sendJson('POST', '/api/auth/login', $body, ['CONTENT_TYPE' => 'text/plain']);
        $this->assertProblem(415);

        $this->sendJson('POST', '/api/auth/register', $body, ['CONTENT_TYPE' => 'application/json; charset=utf-8']);
        self::assertResponseStatusCodeSame(201);
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function writesWithoutBody(): iterable
    {
        yield 'delete' => ['DELETE', '/api/todos/ZEN00001'];
        yield 'complete' => ['POST', '/api/todos/ZEN00001/complete'];
        yield 'incomplete' => ['POST', '/api/todos/ZEN00001/incomplete'];
        yield 'logout' => ['POST', '/api/auth/logout'];
    }

    #[DataProvider('writesWithoutBody')]
    public function testBodyOnWriteWithoutBodyMustBeJsonAndChangesNothing(string $method, string $uri): void
    {
        $this->register('Anette');
        $this->createTodo('Original');

        $this->sendJson($method, $uri, 'done', ['CONTENT_TYPE' => 'text/plain']);

        $this->assertProblem(415);
        $this->client->request('GET', '/api/me');
        self::assertResponseStatusCodeSame(200);
        $this->client->request('GET', '/api/todos');
        self::assertSame([['key' => 'ZEN00001', 'title' => 'Original', 'description' => '', 'done' => false]], $this->body());
    }

    public function testUnknownPathIsProblemWhateverTheAcceptHeader(): void
    {
        $this->client->request('GET', '/api/missing', server: ['HTTP_ACCEPT' => 'text/html']);

        $this->assertProblem(404);
        self::assertSame('about:blank', $this->body()['type']);
    }
}
