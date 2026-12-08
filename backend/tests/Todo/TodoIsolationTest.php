<?php

declare(strict_types=1);

namespace App\Tests\Todo;

use App\Tests\ApiTestCase;
use PHPUnit\Framework\Attributes\DataProvider;

/**
 * Users see and change only their own todos; X-User-Id stops a request meant for another user.
 */
final class TodoIsolationTest extends ApiTestCase
{
    public function testSameKeyOfAnotherUserStaysUnchanged(): void
    {
        $this->register('Brenda');
        $this->createTodo('Brenda’s', 'Keep me');
        $this->client->restart();
        $this->register('Anette');
        $this->createTodo('Anette’s');

        $this->client->request('GET', '/api/todos/ZEN00001');
        self::assertSame('Anette’s', $this->body()['title']);
        $this->sendJson('PUT', '/api/todos/ZEN00001', ['title' => 'Changed']);
        self::assertResponseIsSuccessful();
        $this->client->request('POST', '/api/todos/ZEN00001/complete');
        self::assertResponseIsSuccessful();
        $this->client->request('DELETE', '/api/todos/ZEN00001');
        self::assertResponseStatusCodeSame(204);

        $this->login('Brenda');
        $this->client->request('GET', '/api/todos/ZEN00001');
        self::assertSame(['key' => 'ZEN00001', 'title' => 'Brenda’s', 'description' => 'Keep me', 'done' => false], $this->body());
    }

    public function testListHasOnlyOwnTodos(): void
    {
        $this->register('Brenda');
        $this->createTodo('Brenda’s first');
        $this->createTodo('Brenda’s second');
        $this->client->restart();
        $this->register('Anette');
        $this->createTodo('Anette’s', 'Mine');

        $this->client->request('GET', '/api/todos');

        self::assertResponseIsSuccessful();
        self::assertSame([['key' => 'ZEN00001', 'title' => 'Anette’s', 'description' => 'Mine', 'done' => false]], $this->body());
    }

    public function testKeyOfAnotherUserIsNotFound(): void
    {
        $this->register('Brenda');
        $this->createTodo();
        $this->createTodo();
        $this->client->restart();
        $this->register('Anette');
        $this->createTodo();

        $this->client->request('GET', '/api/todos/ZEN00002');

        $this->assertProblem(404);
    }

    public function testOtherUserIdIsConflictAndChangesNothing(): void
    {
        $this->register('Brenda');
        $brendaId = $this->currentUserId();
        $this->client->restart();
        $this->register('Anette');
        $this->createTodo('Original');
        $foreign = ['HTTP_X_USER_ID' => $brendaId];

        $this->sendJson('PUT', '/api/todos/ZEN00001', ['title' => 'Changed'], $foreign);
        $this->assertSessionUserMismatch();
        $this->client->request('DELETE', '/api/todos/ZEN00001', server: $foreign);
        $this->assertSessionUserMismatch();

        $this->client->request('GET', '/api/todos/ZEN00001');
        self::assertResponseIsSuccessful();
        self::assertSame('Original', $this->body()['title']);
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function otherCheckedEndpoints(): iterable
    {
        yield 'list' => ['GET', '/api/todos'];
        yield 'create' => ['POST', '/api/todos'];
        yield 'show' => ['GET', '/api/todos/ZEN00001'];
        yield 'complete' => ['POST', '/api/todos/ZEN00001/complete'];
        yield 'incomplete' => ['POST', '/api/todos/ZEN00001/incomplete'];
    }

    #[DataProvider('otherCheckedEndpoints')]
    public function testOtherUserIdIsConflictOnEveryEndpoint(string $method, string $uri): void
    {
        $this->register('Brenda');
        $brendaId = $this->currentUserId();
        $this->client->restart();
        $this->register('Anette');
        $this->createTodo('Original');

        $this->sendJson($method, $uri, ['title' => 'Changed'], ['HTTP_X_USER_ID' => $brendaId]);

        $this->assertSessionUserMismatch();
        $this->client->request('GET', '/api/todos');
        self::assertSame([['key' => 'ZEN00001', 'title' => 'Original', 'description' => '', 'done' => false]], $this->body());
    }

    public function testOwnUserIdOrNoneIsAccepted(): void
    {
        $this->register('Anette');
        $own = ['HTTP_X_USER_ID' => $this->currentUserId()];
        $this->createTodo();
        $this->createTodo();

        $this->sendJson('PUT', '/api/todos/ZEN00001', ['title' => 'Changed'], $own);
        self::assertResponseStatusCodeSame(200);
        $this->client->request('DELETE', '/api/todos/ZEN00001', server: $own);
        self::assertResponseStatusCodeSame(204);

        $this->sendJson('PUT', '/api/todos/ZEN00002', ['title' => 'Changed']);
        self::assertResponseStatusCodeSame(200);
        $this->client->request('DELETE', '/api/todos/ZEN00002');
        self::assertResponseStatusCodeSame(204);
    }

    public function testUserIdIsComparedAsUuid(): void
    {
        $this->register('Anette');
        $userId = $this->currentUserId();
        $this->createTodo();

        $this->client->request('GET', '/api/todos/ZEN00001', server: ['HTTP_X_USER_ID' => strtoupper($userId)]);
        self::assertResponseStatusCodeSame(200);

        $this->client->request('GET', '/api/todos/ZEN00001', server: ['HTTP_X_USER_ID' => 'nonsense']);
        $this->assertSessionUserMismatch();
    }

    public function testMeIgnoresUserId(): void
    {
        $this->register('Brenda');
        $brendaId = $this->currentUserId();
        $this->client->restart();
        $this->register('Anette');

        $this->client->request('GET', '/api/me', server: ['HTTP_X_USER_ID' => $brendaId]);

        self::assertResponseStatusCodeSame(200);
        self::assertSame('Anette', $this->body()['username']);
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function endpoints(): iterable
    {
        yield 'list' => ['GET', '/api/todos'];
        yield 'create' => ['POST', '/api/todos'];
        yield 'show' => ['GET', '/api/todos/ZEN00001'];
        yield 'update' => ['PUT', '/api/todos/ZEN00001'];
        yield 'delete' => ['DELETE', '/api/todos/ZEN00001'];
        yield 'complete' => ['POST', '/api/todos/ZEN00001/complete'];
        yield 'incomplete' => ['POST', '/api/todos/ZEN00001/incomplete'];
    }

    #[DataProvider('endpoints')]
    public function testLoggedOutIsUnauthorizedEvenWithUserId(string $method, string $uri): void
    {
        $this->register('Anette');
        $userId = $this->currentUserId();
        $this->createTodo();
        $this->client->request('POST', '/api/auth/logout');

        $this->sendJson($method, $uri, ['title' => 'A'], ['HTTP_X_USER_ID' => $userId]);

        $this->assertProblem(401);
    }

    private function assertSessionUserMismatch(): void
    {
        $this->assertProblem(409);
        self::assertSame('urn:zentask:problem:session-user-mismatch', $this->body()['type']);
    }
}
