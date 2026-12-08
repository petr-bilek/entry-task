<?php

declare(strict_types=1);

namespace App\Tests;

use Doctrine\DBAL\Connection;
use Doctrine\DBAL\ParameterType;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Uid\UuidV7;

/**
 * Functional API tests: DAMA rolls the database back after each test.
 */
abstract class ApiTestCase extends WebTestCase
{
    protected KernelBrowser $client;

    protected function setUp(): void
    {
        $this->client = static::createClient();

        // Login throttling counts attempts in the cache, which DAMA does not roll back; every test starts from zero.
        static::getContainer()->get('cache.rate_limiter')->clear();
    }

    /**
     * @param array<string, string> $server extra server parameters, e.g. HTTP_ORIGIN
     */
    protected function sendJson(string $method, string $uri, mixed $body, array $server = []): Response
    {
        $content = \is_string($body) ? $body : json_encode($body, \JSON_THROW_ON_ERROR);
        $this->client->request($method, $uri, server: $server + ['CONTENT_TYPE' => 'application/json'], content: $content);

        return $this->client->getResponse();
    }

    protected function register(string $username, string $password = 'password1', ?string $passwordConfirmation = null): Response
    {
        return $this->sendJson('POST', '/api/auth/register', [
            'username' => $username,
            'password' => $password,
            'passwordConfirmation' => $passwordConfirmation ?? $password,
        ]);
    }

    protected function login(string $username, string $password = 'password1'): Response
    {
        return $this->sendJson('POST', '/api/auth/login', ['username' => $username, 'password' => $password]);
    }

    protected function createTodo(string $title = 'Task', ?string $description = null): Response
    {
        return $this->sendJson('POST', '/api/todos', ['title' => $title, 'description' => $description]);
    }

    /**
     * Inserts a todo past the API, e.g. with a key the current configuration would not make.
     */
    protected function insertTodo(string $userId, string $key, ?UuidV7 $id = null): void
    {
        $id ??= Uuid::v7();
        static::getContainer()->get(Connection::class)->insert('todo', [
            'id' => $id->toRfc4122(),
            'user_id' => $userId,
            'key' => $key,
            'number' => (int) ltrim($key, 'A..Z'),
            'title' => $key,
            'description' => '',
            'done' => false,
            'created_at' => $id->getDateTime()->format('Y-m-d H:i:sP'),
        ], ['done' => ParameterType::BOOLEAN]);
    }

    protected function currentUserId(): string
    {
        $this->client->request('GET', '/api/me');
        $id = $this->body()['id'];
        \assert(\is_string($id));

        return $id;
    }

    /**
     * @return array<mixed>
     */
    protected function body(?Response $response = null): array
    {
        $body = json_decode((string) ($response ?? $this->client->getResponse())->getContent(), true, flags: \JSON_THROW_ON_ERROR);
        \assert(\is_array($body));

        return $body;
    }

    protected function assertProblem(int $status, ?Response $response = null): void
    {
        $response ??= $this->client->getResponse();
        self::assertSame($status, $response->getStatusCode());
        self::assertSame('application/problem+json', $response->headers->get('Content-Type'));
        self::assertSame($status, $this->body($response)['status']);
    }

    /**
     * @return list<string> property paths of a 422 Problem
     */
    protected function violationPaths(): array
    {
        $this->assertProblem(422);
        $body = $this->body();
        self::assertSame('https://symfony.com/errors/validation', $body['type']);
        \assert(\is_array($body['violations']));

        $paths = [];
        foreach ($body['violations'] as $violation) {
            \assert(\is_array($violation) && \is_string($violation['propertyPath']));
            $paths[] = $violation['propertyPath'];
        }

        return array_values(array_unique($paths));
    }
}
