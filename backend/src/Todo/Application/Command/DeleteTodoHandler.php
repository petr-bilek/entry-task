<?php

declare(strict_types=1);

namespace App\Todo\Application\Command;

use App\Todo\Domain\TodoRepository;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

/**
 * The key counter is left as it is, so the deleted todo's key is never given out again.
 */
#[AsMessageHandler(bus: 'command.bus')]
final readonly class DeleteTodoHandler
{
    public function __construct(private TodoRepository $todos)
    {
    }

    public function __invoke(DeleteTodo $command): void
    {
        $this->todos->remove($this->todos->get($command->userId, $command->key));
    }
}
