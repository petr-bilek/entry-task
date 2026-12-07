<?php

declare(strict_types=1);

namespace App\Tests\Shared;

use App\Tests\ApiTestCase;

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
        $this->sendJson('POST', '/api/auth/register', ['username' => 'Anette', 'password' => 'password1'], ['HTTP_ORIGIN' => 'http://localhost']);
        self::assertResponseStatusCodeSame(201);

        $this->client->restart();
        $this->register('Brenda');
        self::assertResponseStatusCodeSame(201);
    }

    public function testForeignOriginCanRead(): void
    {
        $this->register('Anette');

        $this->client->request('GET', '/api/me', server: ['HTTP_ORIGIN' => 'http://evil.example']);

        self::assertResponseIsSuccessful();
    }

    public function testBodyMustBeJson(): void
    {
        $body = '{"username":"Anette","password":"password1"}';

        $this->sendJson('POST', '/api/auth/register', $body, ['CONTENT_TYPE' => 'text/plain']);
        $this->assertProblem(415);

        $this->sendJson('POST', '/api/auth/login', $body, ['CONTENT_TYPE' => 'text/plain']);
        $this->assertProblem(415);

        $this->sendJson('POST', '/api/auth/register', $body, ['CONTENT_TYPE' => 'application/json; charset=utf-8']);
        self::assertResponseStatusCodeSame(201);
    }

    public function testUnknownPathIsProblemWhateverTheAcceptHeader(): void
    {
        $this->client->request('GET', '/api/neni', server: ['HTTP_ACCEPT' => 'text/html']);

        $this->assertProblem(404);
        self::assertSame('about:blank', $this->body()['type']);
    }
}
