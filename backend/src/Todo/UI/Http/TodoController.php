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
use App\Todo\Application\TodoDto;
use App\Todo\Domain\TodoKey;
use Nelmio\ApiDocBundle\Attribute\Model;
use Nelmio\ApiDocBundle\Attribute\Security;
use OpenApi\Attributes as OA;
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
#[OA\Parameter(
    name: 'X-User-Id',
    description: 'The id of the user the client expects; anything else than the UUID of the session user gets 409. Without the header nothing is checked.',
    in: 'header',
    required: false,
    schema: new OA\Schema(type: 'string', format: 'uuid'),
)]
#[OA\Response(response: 401, ref: '#/components/responses/Unauthorized')]
#[Security(name: 'session')]
final readonly class TodoController
{
    private const string KEY = '/{key<'.TodoKey::PATTERN.'>}';
    // The route requirement must not be anchored, an OpenAPI pattern must: unanchored it matches any text containing a key.
    private const string KEY_SCHEMA = '^'.TodoKey::PATTERN.'$';

    public function __construct(private MessageBusInterface $commandBus, private QueryBus $queryBus)
    {
    }

    #[OA\Response(response: 200, description: 'Todos of the current user in the order they were created.', content: new OA\JsonContent(type: 'array', items: new OA\Items(ref: new Model(type: TodoDto::class))))]
    #[OA\Response(response: 409, ref: '#/components/responses/SessionUserMismatch')]
    #[Route('', name: 'list', methods: ['GET'])]
    public function list(UserId $userId): JsonResponse
    {
        return new JsonResponse($this->queryBus->ask(new ListTodos($userId)));
    }

    #[OA\Response(response: 201, description: 'The created todo.', headers: [
        new OA\Header(header: 'Location', description: 'The URL of the todo.', schema: new OA\Schema(type: 'string', example: '/api/todos/ZEN00001')),
    ], content: new Model(type: TodoDto::class))]
    #[OA\Response(response: 400, ref: '#/components/responses/BadRequest')]
    #[OA\Response(response: 403, ref: '#/components/responses/ForeignOrigin')]
    #[OA\Response(
        response: 409,
        description: 'The user has run out of keys, or X-User-Id is not the UUID of the session user (type urn:zentask:problem:session-user-mismatch).',
        content: new OA\MediaType(mediaType: 'application/problem+json', schema: new OA\Schema(ref: '#/components/schemas/Problem')),
    )]
    #[OA\Response(response: 415, ref: '#/components/responses/UnsupportedMediaType')]
    #[OA\Response(response: 422, ref: '#/components/responses/ValidationFailed')]
    #[Route('', name: 'create', methods: ['POST'])]
    public function create(UserId $userId, #[MapRequestPayload(acceptFormat: 'json')] TodoRequest $request): JsonResponse
    {
        // The key is made inside the command, so the todo is read by its id.
        $id = Uuid::v7()->toRfc4122();
        $this->commandBus->dispatch(new CreateTodo($id, $userId, $request->title, $request->description));
        $todo = $this->queryBus->ask(new GetTodoById($userId, $id));

        return new JsonResponse($todo, 201, ['Location' => '/api/todos/'.$todo->key]);
    }

    #[OA\Response(response: 200, description: 'The todo.', content: new Model(type: TodoDto::class))]
    #[OA\Response(response: 404, ref: '#/components/responses/NotFound')]
    #[OA\Response(response: 409, ref: '#/components/responses/SessionUserMismatch')]
    #[OA\PathParameter(name: 'key', schema: new OA\Schema(type: 'string', pattern: self::KEY_SCHEMA))]
    #[Route(self::KEY, name: 'show', methods: ['GET'])]
    public function show(UserId $userId, string $key): JsonResponse
    {
        return new JsonResponse($this->queryBus->ask(new GetTodoByKey($userId, $key)));
    }

    #[OA\Response(response: 200, description: 'The updated todo.', content: new Model(type: TodoDto::class))]
    #[OA\Response(response: 400, ref: '#/components/responses/BadRequest')]
    #[OA\Response(response: 403, ref: '#/components/responses/ForeignOrigin')]
    #[OA\Response(response: 404, ref: '#/components/responses/NotFound')]
    #[OA\Response(response: 409, ref: '#/components/responses/SessionUserMismatch')]
    #[OA\Response(response: 415, ref: '#/components/responses/UnsupportedMediaType')]
    #[OA\Response(response: 422, ref: '#/components/responses/ValidationFailed')]
    #[OA\PathParameter(name: 'key', schema: new OA\Schema(type: 'string', pattern: self::KEY_SCHEMA))]
    #[Route(self::KEY, name: 'update', methods: ['PUT'])]
    public function update(UserId $userId, string $key, #[MapRequestPayload(acceptFormat: 'json')] TodoRequest $request): JsonResponse
    {
        $this->commandBus->dispatch(new UpdateTodo($userId, $key, $request->title, $request->description));

        return new JsonResponse($this->queryBus->ask(new GetTodoByKey($userId, $key)));
    }

    #[OA\Response(response: 204, description: 'The todo is deleted.')]
    #[OA\Response(response: 403, ref: '#/components/responses/ForeignOrigin')]
    #[OA\Response(response: 404, ref: '#/components/responses/NotFound')]
    #[OA\Response(response: 409, ref: '#/components/responses/SessionUserMismatch')]
    #[OA\Response(response: 415, ref: '#/components/responses/UnsupportedMediaType')]
    #[OA\PathParameter(name: 'key', schema: new OA\Schema(type: 'string', pattern: self::KEY_SCHEMA))]
    #[Route(self::KEY, name: 'delete', methods: ['DELETE'])]
    public function delete(UserId $userId, string $key): Response
    {
        $this->commandBus->dispatch(new DeleteTodo($userId, $key));

        return new Response(status: 204);
    }

    #[OA\Response(response: 200, description: 'The todo, done; also when it already was.', content: new Model(type: TodoDto::class))]
    #[OA\Response(response: 403, ref: '#/components/responses/ForeignOrigin')]
    #[OA\Response(response: 404, ref: '#/components/responses/NotFound')]
    #[OA\Response(response: 409, ref: '#/components/responses/SessionUserMismatch')]
    #[OA\Response(response: 415, ref: '#/components/responses/UnsupportedMediaType')]
    #[OA\PathParameter(name: 'key', schema: new OA\Schema(type: 'string', pattern: self::KEY_SCHEMA))]
    #[Route(self::KEY.'/complete', name: 'complete', methods: ['POST'])]
    public function complete(UserId $userId, string $key): JsonResponse
    {
        return $this->setDone($userId, $key, true);
    }

    #[OA\Response(response: 200, description: 'The todo, not done; also when it already was not.', content: new Model(type: TodoDto::class))]
    #[OA\Response(response: 403, ref: '#/components/responses/ForeignOrigin')]
    #[OA\Response(response: 404, ref: '#/components/responses/NotFound')]
    #[OA\Response(response: 409, ref: '#/components/responses/SessionUserMismatch')]
    #[OA\Response(response: 415, ref: '#/components/responses/UnsupportedMediaType')]
    #[OA\PathParameter(name: 'key', schema: new OA\Schema(type: 'string', pattern: self::KEY_SCHEMA))]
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
