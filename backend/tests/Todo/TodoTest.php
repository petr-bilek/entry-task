<?php

declare(strict_types=1);

namespace App\Tests\Todo;

use App\Tests\ApiTestCase;
use Doctrine\DBAL\Connection;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\Uid\Uuid;

final class TodoTest extends ApiTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->register('Anette');
    }

    public function testCreatesTrimmedTodo(): void
    {
        $response = $this->createTodo(' Buy milk ', ' 2 l ');

        self::assertSame(201, $response->getStatusCode());
        self::assertSame(['key' => 'ZEN00001', 'title' => 'Buy milk', 'description' => '2 l', 'done' => false], $this->body());
        self::assertSame('/api/todos/ZEN00001', $response->headers->get('Location'));
    }

    public function testCreatedTodoRecordsWhenItWasCreated(): void
    {
        // Whole seconds, like the column (TIMESTAMP(0)).
        $before = new \DateTimeImmutable('@'.time());
        $this->createTodo();
        $after = new \DateTimeImmutable('@'.(time() + 1));

        $createdAt = static::getContainer()->get(Connection::class)->fetchOne("SELECT created_at FROM todo WHERE key = 'ZEN00001'");
        \assert(\is_string($createdAt));
        $createdAt = new \DateTimeImmutable($createdAt);

        self::assertGreaterThanOrEqual($before, $createdAt);
        self::assertLessThanOrEqual($after, $createdAt);
    }

    public function testMissingOrNullDescriptionIsEmpty(): void
    {
        $this->sendJson('POST', '/api/todos', ['title' => 'A']);
        self::assertResponseStatusCodeSame(201);
        self::assertSame('', $this->body()['description']);

        $this->sendJson('POST', '/api/todos', ['title' => 'A', 'description' => null]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame('', $this->body()['description']);
    }

    /**
     * @return iterable<string, array{string, string, list<string>}>
     */
    public static function fields(): iterable
    {
        yield 'blank title' => ['   ', '', ['title']];
        yield 'title of a no-break space' => ["\u{00A0}", '', ['title']];
        yield 'title of an ideographic space' => ["\u{3000}", '', ['title']];
        yield 'NUL in title' => ["Buy\u{0000}milk", '', ['title']];
        yield 'NUL in description' => ['A', "Buy\u{0000}milk", ['description']];
        yield '255-character title' => [str_repeat('a', 255), '', []];
        yield '256-character title' => [str_repeat('a', 256), '', ['title']];
        yield '10 000-character description' => ['A', str_repeat('a', 10000), []];
        yield '10 001-character description' => ['A', str_repeat('a', 10001), ['description']];
    }

    /**
     * @param list<string> $violations
     */
    #[DataProvider('fields')]
    public function testFieldRules(string $title, string $description, array $violations): void
    {
        $this->createTodo($title, $description);

        if ([] === $violations) {
            self::assertResponseStatusCodeSame(201);

            return;
        }
        self::assertSame($violations, $this->violationPaths());
        $this->client->request('GET', '/api/todos');
        self::assertSame([], $this->body());
    }

    public function testListsTodosInOrderOfCreation(): void
    {
        $this->client->request('GET', '/api/todos');
        self::assertResponseIsSuccessful();
        self::assertSame([], $this->body());

        $this->createTodo('First');
        $this->createTodo('Second');
        $this->createTodo('Third');

        $this->client->request('GET', '/api/todos');
        self::assertSame([
            ['key' => 'ZEN00001', 'title' => 'First', 'description' => '', 'done' => false],
            ['key' => 'ZEN00002', 'title' => 'Second', 'description' => '', 'done' => false],
            ['key' => 'ZEN00003', 'title' => 'Third', 'description' => '', 'done' => false],
        ], $this->body());
    }

    /**
     * The id is made before the counter lock, so two creations at the same time can have ids in the other order.
     */
    public function testListIsOrderedByKeyNumberNotById(): void
    {
        $userId = $this->currentUserId();
        $earlier = Uuid::v7();
        $later = Uuid::v7();
        $this->insertTodo($userId, 'ZEN00002', $earlier);
        $this->insertTodo($userId, 'ZEN00001', $later);
        // A key under an older prefix keeps its place by number, not by the letters.
        $this->insertTodo($userId, 'A00003');

        $this->client->request('GET', '/api/todos');

        self::assertSame(['ZEN00001', 'ZEN00002', 'A00003'], array_column($this->body(), 'key'));
    }

    public function testShowsTodoByKey(): void
    {
        $this->createTodo('Buy milk');

        $this->client->request('GET', '/api/todos/ZEN00001');
        self::assertResponseIsSuccessful();
        self::assertSame('Buy milk', $this->body()['title']);

        $this->client->request('GET', '/api/todos/ZEN09999');
        $this->assertProblem(404);

        $this->client->request('GET', '/api/todos/zen00001');
        $this->assertProblem(404);
    }

    public function testUpdateWithoutDescriptionClearsIt(): void
    {
        $this->createTodo('Old', 'Some description');

        $this->sendJson('PUT', '/api/todos/ZEN00001', ['title' => 'New']);

        self::assertResponseIsSuccessful();
        self::assertSame(['key' => 'ZEN00001', 'title' => 'New', 'description' => '', 'done' => false], $this->body());
    }

    public function testUpdateErrors(): void
    {
        $this->createTodo('Old');

        $this->sendJson('PUT', '/api/todos/ZEN09999', ['title' => 'New']);
        $this->assertProblem(404);

        $this->sendJson('PUT', '/api/todos/ZEN00001', ['title' => '']);
        self::assertSame(['title'], $this->violationPaths());

        $this->sendJson('PUT', '/api/todos/ZEN00001', ['title' => "Buy\u{0000}milk"]);
        self::assertSame(['title'], $this->violationPaths());

        $this->client->request('GET', '/api/todos/ZEN00001');
        self::assertSame('Old', $this->body()['title']);
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function writesWithoutBody(): iterable
    {
        yield 'delete' => ['DELETE', '/api/todos/ZEN09999'];
        yield 'complete' => ['POST', '/api/todos/ZEN09999/complete'];
        yield 'incomplete' => ['POST', '/api/todos/ZEN09999/incomplete'];
    }

    #[DataProvider('writesWithoutBody')]
    public function testWriteToMissingKeyIsNotFound(string $method, string $uri): void
    {
        $this->createTodo();

        $this->client->request($method, $uri);

        $this->assertProblem(404);
    }

    public function testDeletesTodo(): void
    {
        $this->createTodo();

        $this->client->request('DELETE', '/api/todos/ZEN00001');
        self::assertResponseStatusCodeSame(204);

        $this->client->request('GET', '/api/todos/ZEN00001');
        $this->assertProblem(404);
    }

    public function testCompleteAndIncompleteAreRepeatable(): void
    {
        $this->createTodo();

        foreach (['complete' => true, 'incomplete' => false] as $action => $done) {
            for ($i = 0; $i < 2; ++$i) {
                $this->client->request('POST', '/api/todos/ZEN00001/'.$action);
                self::assertResponseIsSuccessful();
                self::assertSame($done, $this->body()['done']);
            }
        }
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function writesWithBody(): iterable
    {
        yield 'create' => ['POST', '/api/todos'];
        yield 'update' => ['PUT', '/api/todos/ZEN00001'];
    }

    #[DataProvider('writesWithBody')]
    public function testUnreadableBodyIsBadRequestAndChangesNothing(string $method, string $uri): void
    {
        $this->createTodo('Original');

        $this->sendJson($method, $uri, '{"title":');

        $this->assertProblem(400);
        $this->assertOnlyOriginalTodo();
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function writes(): iterable
    {
        yield from self::writesWithBody();
        yield 'delete' => ['DELETE', '/api/todos/ZEN00001'];
        yield 'complete' => ['POST', '/api/todos/ZEN00001/complete'];
        yield 'incomplete' => ['POST', '/api/todos/ZEN00001/incomplete'];
    }

    #[DataProvider('writes')]
    public function testForeignOriginCannotWriteAndChangesNothing(string $method, string $uri): void
    {
        $this->createTodo('Original');

        $this->sendJson($method, $uri, ['title' => 'Changed'], ['HTTP_ORIGIN' => 'http://evil.example']);

        $this->assertProblem(403);
        $this->assertOnlyOriginalTodo();
    }

    public function testUpdateBodyMustBeJson(): void
    {
        $this->createTodo('Original');

        $this->sendJson('PUT', '/api/todos/ZEN00001', '{"title":"Changed"}', ['CONTENT_TYPE' => 'text/plain']);

        $this->assertProblem(415);
        $this->assertOnlyOriginalTodo();
    }

    public function testBodyMustBeJsonButWritesWithoutBodyNeedNoContentType(): void
    {
        $this->sendJson('POST', '/api/todos', '{"title":"A"}', ['CONTENT_TYPE' => 'text/plain']);
        $this->assertProblem(415);

        $this->createTodo();
        $this->client->request('POST', '/api/todos/ZEN00001/complete');
        self::assertResponseStatusCodeSame(200);

        $this->client->request('DELETE', '/api/todos/ZEN00001');
        self::assertResponseStatusCodeSame(204);
    }

    private function assertOnlyOriginalTodo(): void
    {
        $this->client->request('GET', '/api/todos');
        self::assertSame([['key' => 'ZEN00001', 'title' => 'Original', 'description' => '', 'done' => false]], $this->body());
    }
}
