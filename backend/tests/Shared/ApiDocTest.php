<?php

declare(strict_types=1);

namespace App\Tests\Shared;

use App\Tests\ApiTestCase;

final class ApiDocTest extends ApiTestCase
{
    public function testSchemaIsPublicAndDescribesEveryOperation(): void
    {
        $operations = array_keys($this->operations());
        sort($operations);

        self::assertSame([
            'DELETE /api/todos/{key}',
            'GET /api/me',
            'GET /api/todos',
            'GET /api/todos/{key}',
            'POST /api/auth/login',
            'POST /api/auth/logout',
            'POST /api/auth/register',
            'POST /api/todos',
            'POST /api/todos/{key}/complete',
            'POST /api/todos/{key}/incomplete',
            'PUT /api/todos/{key}',
        ], $operations);
    }

    public function testOperationsBehindTheFirewallNeedTheSessionCookie(): void
    {
        foreach ($this->operations() as $name => $operation) {
            $public = str_starts_with($name, 'POST /api/auth/');
            self::assertSame($public ? null : [['session' => []]], $operation['security'] ?? null, $name);
        }
    }

    public function testKeyParameterMatchesOnlyAWholeKey(): void
    {
        $patterns = [];
        foreach ($this->operations() as $name => $operation) {
            \assert(\is_array($operation['parameters'] ?? []));
            foreach ($operation['parameters'] ?? [] as $parameter) {
                \assert(\is_array($parameter) && \is_array($parameter['schema']));
                if ('key' === $parameter['name']) {
                    \assert(\is_string($parameter['schema']['pattern']));
                    $patterns[$name] = $parameter['schema']['pattern'];
                }
            }
        }

        self::assertCount(5, $patterns);
        foreach ($patterns as $name => $pattern) {
            // JSON Schema patterns are not anchored by themselves, like preg_match without ^ and $.
            self::assertSame(1, preg_match('/'.$pattern.'/', 'ZEN00001'), $name);
            self::assertSame(0, preg_match('/'.$pattern.'/', 'xZEN00001'), $name);
        }
    }

    public function testSwaggerUiIsPublic(): void
    {
        $this->client->request('GET', '/api/doc');

        self::assertResponseIsSuccessful();
        self::assertResponseHeaderSame('Content-Type', 'text/html; charset=UTF-8');
    }

    /**
     * @return array<string, array<mixed>> operations of /api/doc.json by "METHOD /path"
     */
    private function operations(): array
    {
        $this->client->request('GET', '/api/doc.json');
        self::assertResponseIsSuccessful();
        self::assertSame('application/json', $this->client->getResponse()->headers->get('Content-Type'));
        $paths = $this->body()['paths'];
        \assert(\is_array($paths));

        $operations = [];
        foreach ($paths as $path => $methods) {
            \assert(\is_array($methods));
            foreach ($methods as $method => $operation) {
                if ('parameters' !== $method) {
                    \assert(\is_array($operation));
                    $operations[strtoupper((string) $method).' '.$path] = $operation;
                }
            }
        }

        return $operations;
    }
}
