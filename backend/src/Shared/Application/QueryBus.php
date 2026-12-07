<?php

declare(strict_types=1);

namespace App\Shared\Application;

use Symfony\Component\Messenger\HandleTrait;
use Symfony\Component\Messenger\MessageBusInterface;

/**
 * Typed access to Messenger's query.bus: exactly one handler, its result returned as the query's T.
 */
final class QueryBus
{
    use HandleTrait;

    public function __construct(MessageBusInterface $queryBus)
    {
        $this->messageBus = $queryBus;
    }

    /**
     * @template T
     *
     * @param Query<T> $query
     *
     * @return T
     */
    public function ask(Query $query): mixed
    {
        /** @var T $result */
        $result = $this->handle($query);

        return $result;
    }
}
