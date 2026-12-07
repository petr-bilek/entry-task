<?php

declare(strict_types=1);

namespace App\Todo\Application\Command;

use App\Todo\Domain\TodoRepository;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler(bus: 'command.bus')]
final readonly class UpdateTodoHandler
{
    public function __construct(private TodoRepository $todos)
    {
    }

    public function __invoke(UpdateTodo $command): void
    {
        $this->todos->get($command->userId, $command->key)->update($command->title, $command->description);
    }
}
