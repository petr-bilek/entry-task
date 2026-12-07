<?php

declare(strict_types=1);

namespace App\Todo\UI\Http;

use App\Shared\Application\QueryBus;
use App\Shared\Domain\UserId;
use App\Todo\Application\Command\CreateTodo;
use App\Todo\Application\Command\DeleteTodo;
use App\Todo\Application\Command\SetTodoDone;
use App\Todo\Application\Command\UpdateTodo;
use App\Todo\Application\Query\GetTodoById;
use App\Todo\Application\Query\GetTodoByKey;
use App\Todo\Application\Query\ListTodos;
use App\Todo\Domain\TodoKey;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Messenger\MessageBusInterface;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Uid\Uuid;

/**
 * Route names start with "api_todos_": SessionUserListener checks X-User-Id on them.
 * The key requirement is general, not taken from the configuration, so keys under an older prefix still open;
 * any other key is 404 like a missing one.
 */
#[AsController]
#[Route('/api/todos', name: 'api_todos_')]
final readonly class TodoController
{
    private const string KEY = '/{key<'.TodoKey::PATTERN.'>}';

    public function __construct(private MessageBusInterface $commandBus, private QueryBus $queryBus)
    {
    }

    #[Route('', name: 'list', methods: ['GET'])]
    public function list(UserId $userId): JsonResponse
    {
        return new JsonResponse($this->queryBus->ask(new ListTodos($userId)));
    }

    #[Route('', name: 'create', methods: ['POST'])]
    public function create(UserId $userId, #[MapRequestPayload(acceptFormat: 'json')] TodoRequest $request): JsonResponse
    {
        // UUID v7 orders the list by creation (D26); the key is made inside the command, so the todo is read by id.
        $id = Uuid::v7()->toRfc4122();
        $this->commandBus->dispatch(new CreateTodo($id, $userId, $request->title, $request->description));
        $todo = $this->queryBus->ask(new GetTodoById($userId, $id));

        return new JsonResponse($todo, 201, ['Location' => '/api/todos/'.$todo->key]);
    }

    #[Route(self::KEY, name: 'show', methods: ['GET'])]
    public function show(UserId $userId, string $key): JsonResponse
    {
        return new JsonResponse($this->queryBus->ask(new GetTodoByKey($userId, $key)));
    }

    #[Route(self::KEY, name: 'update', methods: ['PUT'])]
    public function update(UserId $userId, string $key, #[MapRequestPayload(acceptFormat: 'json')] TodoRequest $request): JsonResponse
    {
        $this->commandBus->dispatch(new UpdateTodo($userId, $key, $request->title, $request->description));

        return new JsonResponse($this->queryBus->ask(new GetTodoByKey($userId, $key)));
    }

    #[Route(self::KEY, name: 'delete', methods: ['DELETE'])]
    public function delete(UserId $userId, string $key): Response
    {
        $this->commandBus->dispatch(new DeleteTodo($userId, $key));

        return new Response(status: 204);
    }

    #[Route(self::KEY.'/complete', name: 'complete', methods: ['POST'])]
    public function complete(UserId $userId, string $key): JsonResponse
    {
        return $this->setDone($userId, $key, true);
    }

    #[Route(self::KEY.'/incomplete', name: 'incomplete', methods: ['POST'])]
    public function incomplete(UserId $userId, string $key): JsonResponse
    {
        return $this->setDone($userId, $key, false);
    }

    private function setDone(UserId $userId, string $key, bool $done): JsonResponse
    {
        $this->commandBus->dispatch(new SetTodoDone($userId, $key, $done));

        return new JsonResponse($this->queryBus->ask(new GetTodoByKey($userId, $key)));
    }
}
