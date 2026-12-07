<?php

declare(strict_types=1);

namespace App\Tests\Todo;

use App\Tests\ApiTestCase;
use Doctrine\DBAL\Connection;

/**
 * Keys come from the per-user counter: in sequence, never reused, separate for each user.
 */
final class TodoKeySequenceTest extends ApiTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->register('Anette');
    }

    public function testKeysFollowEachOther(): void
    {
        self::assertSame(['ZEN00001', 'ZEN00002'], [$this->createdKey(), $this->createdKey()]);
    }

    public function testKeyOfDeletedTodoIsNotReused(): void
    {
        $this->createTodo();
        $this->createTodo();
        $this->client->request('DELETE', '/api/todos/ZEN00002');
        self::assertResponseStatusCodeSame(204);

        self::assertSame('ZEN00003', $this->createdKey());
    }

    public function testCounterContinuesAfterAllTodosAreDeleted(): void
    {
        $this->createTodo();
        $this->createTodo();
        $this->client->request('DELETE', '/api/todos/ZEN00001');
        $this->client->request('DELETE', '/api/todos/ZEN00002');
        $this->client->request('GET', '/api/todos');
        self::assertSame([], $this->body());

        self::assertSame('ZEN00003', $this->createdKey());
    }

    public function testEachUserCountsFromOne(): void
    {
        $this->createTodo();
        $this->createTodo();
        $this->createTodo();

        $this->client->restart();
        $this->register('Brenda');

        self::assertSame('ZEN00001', $this->createdKey());
    }

    public function testOverflowIsConflictAndChangesNothing(): void
    {
        $this->createTodo();
        $connection = static::getContainer()->get(Connection::class);
        $userId = $this->currentUserId();
        $connection->update('todo_key_counter', ['last_number' => 99999], ['user_id' => $userId]);

        $this->createTodo();

        $this->assertProblem(409);
        self::assertSame('about:blank', $this->body()['type']);
        self::assertSame(99999, $connection->fetchOne('SELECT last_number FROM todo_key_counter WHERE user_id = ?', [$userId]));
        self::assertSame(1, $connection->fetchOne('SELECT COUNT(*) FROM todo WHERE user_id = ?', [$userId]));
    }

    public function testInvalidConfigurationFailsCreationAndSavesNothing(): void
    {
        // The client reboots the kernel before the request, so the new container reads the env again.
        $original = $_ENV['TODO_KEY_PREFIX'] ?? null;
        $_ENV['TODO_KEY_PREFIX'] = 'zen';
        try {
            $this->createTodo();
        } finally {
            if (null === $original) {
                unset($_ENV['TODO_KEY_PREFIX']);
            } else {
                $_ENV['TODO_KEY_PREFIX'] = $original;
            }
        }

        $this->assertProblem(500);
        $connection = static::getContainer()->get(Connection::class);
        self::assertSame(0, $connection->fetchOne('SELECT COUNT(*) FROM todo'));
        self::assertSame(0, $connection->fetchOne('SELECT COUNT(*) FROM todo_key_counter'));
    }

    public function testKeyUnderOlderPrefixStillOpens(): void
    {
        $this->insertTodo($this->currentUserId(), 'ABC00001');

        $this->client->request('GET', '/api/todos/ABC00001');

        self::assertResponseIsSuccessful();
        self::assertSame('ABC00001', $this->body()['key']);
    }

    private function createdKey(): string
    {
        $response = $this->createTodo();
        self::assertSame(201, $response->getStatusCode());
        $key = $this->body($response)['key'];
        \assert(\is_string($key));

        return $key;
    }
}
