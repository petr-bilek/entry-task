<?php

declare(strict_types=1);

namespace App\Tests\User;

use App\Tests\ApiTestCase;

final class SessionTest extends ApiTestCase
{
    public function testMeWithoutSessionIsUnauthorized(): void
    {
        $this->client->request('GET', '/api/me');

        $this->assertProblem(401);
    }

    public function testUnauthorizedResponseStartsNoSession(): void
    {
        $this->client->request('GET', '/api/me');

        $this->assertProblem(401);
        self::assertFalse($this->client->getResponse()->headers->has('Set-Cookie'));
    }

    public function testLogoutEndsTheSession(): void
    {
        $this->register('Anette');

        $this->client->request('POST', '/api/auth/logout');
        self::assertResponseStatusCodeSame(204);

        $this->client->request('GET', '/api/me');
        $this->assertProblem(401);
    }

    public function testLogoutWithoutSession(): void
    {
        $this->client->request('POST', '/api/auth/logout');

        self::assertResponseStatusCodeSame(204);
    }

    public function testLogoutAcceptsOnlyPost(): void
    {
        $this->client->request('GET', '/api/auth/logout');

        $this->assertProblem(405);
    }
}
