<?php

declare(strict_types=1);

namespace App\Tests\Shared;

use App\Tests\ApiTestCase;

final class ApiDocTest extends ApiTestCase
{
    public function testSchemaIsPublicAndDescribesEveryOperation(): void
    {
        $this->client->request('GET', '/api/doc.json');

        self::assertResponseIsSuccessful();
        self::assertSame('application/json', $this->client->getResponse()->headers->get('Content-Type'));
        $paths = $this->body()['paths'];
        \assert(\is_array($paths));

        $operations = [];
        foreach ($paths as $path => $methods) {
            \assert(\is_array($methods));
            foreach (array_keys($methods) as $method) {
                if ('parameters' !== $method) {
                    $operations[] = strtoupper((string) $method).' '.$path;
                }
            }
        }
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

    public function testSwaggerUiIsPublic(): void
    {
        $this->client->request('GET', '/api/doc');

        self::assertResponseIsSuccessful();
        self::assertResponseHeaderSame('Content-Type', 'text/html; charset=UTF-8');
    }
}
