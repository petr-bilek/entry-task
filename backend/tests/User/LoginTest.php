<?php

declare(strict_types=1);

namespace App\Tests\User;

use App\Tests\ApiTestCase;

final class LoginTest extends ApiTestCase
{
    public function testLoginReturnsUserAndRenewsSessionId(): void
    {
        $this->register('Anette');
        $user = $this->body();
        // The browser still holds the cookie of an earlier session (session fixation). Symfony keeps the session id
        // when the same user logs in again, so the earlier session belongs to someone else.
        $this->client->restart();
        $previousSessionId = $this->register('Brenda')->headers->getCookies()[0]->getValue();

        $response = $this->login('Anette');

        self::assertSame(200, $response->getStatusCode());
        self::assertSame($user, $this->body());
        $cookies = $response->headers->getCookies();
        self::assertCount(1, $cookies);
        self::assertSame($_SERVER['SESSION_NAME'], $cookies[0]->getName());
        self::assertNotSame($previousSessionId, $cookies[0]->getValue());

        $this->client->request('GET', '/api/me');
        self::assertSame($user, $this->body());
    }

    public function testUsernameIgnoresLetterCase(): void
    {
        $this->register('Anette');

        self::assertSame(200, $this->login('ANETTE')->getStatusCode());
    }

    public function testUsernameIsNotTrimmed(): void
    {
        $this->register('Anette');

        $this->login(' Anette');

        $this->assertProblem(401);
    }

    public function testPasswordIsNotTrimmed(): void
    {
        $this->register('Anette', ' password1 ');

        $this->login('Anette', 'password1');

        $this->assertProblem(401);
    }

    public function testWrongPasswordAndUnknownUsernameLookTheSame(): void
    {
        $this->register('Anette');

        $this->login('Anette', 'wrong-password');
        $this->assertProblem(401);
        $wrongPassword = $this->client->getResponse()->getContent();

        $this->login('Nobody');
        $this->assertProblem(401);
        self::assertSame($wrongPassword, $this->client->getResponse()->getContent());
    }

    public function testUsernameOutsideAllowedCharactersIsLikeUnknown(): void
    {
        $this->register('Anette');
        $this->login('Nobody');
        $unknown = $this->client->getResponse()->getContent();

        $this->login("anette\u{0}x");

        $this->assertProblem(401);
        self::assertSame($unknown, $this->client->getResponse()->getContent());
    }

    public function testSixthWrongAttemptWithinAMinuteIsThrottled(): void
    {
        $this->register('Anette');

        for ($attempt = 1; $attempt <= 5; ++$attempt) {
            $this->login('Anette', 'wrong-password');
            $this->assertProblem(401);
        }
        $this->login('Anette', 'wrong-password');

        $this->assertProblem(429);
    }

    public function testMissingFieldIsBadRequest(): void
    {
        $this->sendJson('POST', '/api/auth/login', ['username' => 'Anette']);

        $this->assertProblem(400);
    }

    public function testUnreadableJson(): void
    {
        $this->sendJson('POST', '/api/auth/login', '{"username":');

        $this->assertProblem(400);
    }
}
