<?php

declare(strict_types=1);

namespace App\Tests\Todo;

use App\Shared\Domain\UserId;
use App\Todo\Domain\TodoRepository;
use Doctrine\DBAL\Connection;
use Doctrine\DBAL\DriverManager;
use Doctrine\DBAL\Exception\DriverException;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;

/**
 * Two creations of one user at the same time: the second one waits on the counter row instead of reading the same
 * number. DAMA runs every test in one transaction on one connection, so the other creation is a second connection
 * outside it, and the test's transaction gives up waiting after a lock timeout instead of hanging.
 */
final class TodoKeyCounterLockTest extends KernelTestCase
{
    public function testCounterRowIsLockedWhenItIsRead(): void
    {
        $connection = static::getContainer()->get(Connection::class);
        // The test connection's own parameters, typed only as array<mixed> by getParams(); without DAMA's middleware.
        $other = DriverManager::getConnection($connection->getParams()); // @phpstan-ignore argument.type
        // The cleanup fails instead of hanging if a broken nextKey() leaves the test's transaction holding a row lock.
        $other->executeStatement("SET lock_timeout = '5s'");
        $userId = UserId::generate();
        $id = $userId->toString();
        // Committed by the other connection, which DAMA does not roll back; deleted in finally.
        $other->insert('app_user', ['id' => $id, 'username' => 'lock', 'username_canonical' => 'lock-'.$id, 'password' => '']);

        try {
            $other->insert('todo_key_counter', ['user_id' => $id, 'last_number' => 0]);
            $other->beginTransaction();
            $other->fetchOne('SELECT last_number FROM todo_key_counter WHERE user_id = ? FOR UPDATE', [$id]);
            $connection->executeStatement("SET LOCAL lock_timeout = '200ms'");

            try {
                static::getContainer()->get(TodoRepository::class)->nextKey($userId);
                self::fail('nextKey() read the counter while another transaction held its row.');
            } catch (DriverException $exception) {
                self::assertSame('55P03', $exception->getSQLState(), $exception->getMessage());
                // It waits on the read, so two creations cannot both read the same last number.
                self::assertStringContainsString('FOR UPDATE', (string) $exception->getQuery()?->getSQL());
            }
        } finally {
            if ($other->isTransactionActive()) {
                $other->rollBack();
            }
            // The counter row goes with the user (ON DELETE CASCADE).
            $other->delete('app_user', ['id' => $id]);
            $other->close();
        }
    }
}
