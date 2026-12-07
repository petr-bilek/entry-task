<?php

declare(strict_types=1);

namespace App\Todo\Application\Command;

use App\Todo\Domain\Todo;
use App\Todo\Domain\TodoRepository;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler(bus: 'command.bus')]
final readonly class CreateTodoHandler
{
    public function __construct(private TodoRepository $todos)
    {
    }

    public function __invoke(CreateTodo $command): void
    {
        $key = $this->todos->nextKey($command->userId);
        $owner = $this->todos->owner($command->userId);
        $this->todos->add(new Todo($command->id, $owner, $key, $command->title, $command->description));
    }
}
