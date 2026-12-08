# Zentask

My solution of the Omnetic entry task: a Symfony 7.4 REST API with PostgreSQL in `backend/` and the React frontend in
`src/`. The assignment follows below these sections, unchanged.

## Quick start

Needs Docker Engine 25+ with Compose v2 and Node.js 20+ (React Router 7 requires it).

```sh
docker compose up -d --wait   # backend on http://localhost:8080 and PostgreSQL; returns once the backend is healthy
npm install
npm start                     # frontend on http://localhost:5173, /api is proxied to the backend
```

The first start builds the backend image and runs `composer install` and the database migrations; only then does the
`backend` service report healthy (it answers `GET /api/me` with 401). Start the frontend after that: with a plain
`docker compose up` in the foreground, wait until `docker compose ps` shows `backend` as `healthy` and run `npm start`
in a second terminal. Then open http://localhost:5173 and register.

`make dev` does it in one command: `make up`, `npm ci` when the lockfile is newer than the install, then `npm start` in
the foreground. Ctrl+C stops the frontend, `make down` the stack.

## Configuration

The defaults need no `.env`. The optional root `.env` (copy `.env.example`) is read by Docker Compose, Vite and the
`Makefile`. For `docker compose` and `npm start`, a variable exported in the shell wins over it; for `make` targets,
the value from `.env` wins (the `Makefile` includes it).

| Variable               | Default        | What                                                                   |
| ---------------------- | -------------- | ---------------------------------------------------------------------- |
| `COMPOSE_PROJECT_NAME` | `zentask-cqrs` | Compose project: containers, database volume and session cookie name   |
| `BACKEND_PORT`         | `8080`         | backend on `127.0.0.1`; `npm start` proxies `/api` to it               |
| `FRONTEND_PORT`        | `5173`         | `npm start`; a taken port is an error, Vite does not pick the next one |
| `BACKEND_E2E_PORT`     | `8280`         | backend for the end-to-end tests                                       |
| `FRONTEND_E2E_PORT`    | `5373`         | Vite that Playwright starts for the end-to-end tests                   |

- **Port 8080 taken:** put `BACKEND_PORT=8081` into `.env`. Compose publishes the backend there and the Vite proxy
  follows; Swagger UI moves to the same port.
- **A second checkout** (a clone or a worktree next to this one): `cp .env.example .env` and set its own
  `COMPOSE_PROJECT_NAME` and all four ports. The project name in `docker-compose.yml` is fixed, so without that both
  checkouts would share one stack and one database. A port clash is reported by Docker ("port is already allocated")
  and by Vite.
- **Todo keys** (`ZEN00001`): the prefix is `TODO_KEY_PREFIX` (default `ZEN`, 1 to 10 letters A-Z) and the digit count
  `TODO_KEY_DIGITS` (default `5`, 1 to 9). The defaults are in `backend/config/services.yaml`; override them in
  `backend/.env.local`, which is not versioned. The e2e backend shares `backend/`, and the end-to-end tests expect the
  defaults.

## API and OpenAPI

The OpenAPI schema is [`backend/openapi.yaml`](./backend/openapi.yaml), generated from the controllers and request
DTOs by NelmioApiDocBundle: `make openapi` writes it and `make test` fails when it is out of date. The running backend
serves it as Swagger UI on http://localhost:8080/api/doc (on the backend port, not through Vite) and as JSON on
`/api/doc.json`.

- `POST /api/auth/register` (`username`, `password` and `passwordConfirmation`), `POST /api/auth/login`,
  `POST /api/auth/logout`, `GET /api/me`
- `GET` and `POST /api/todos`, `GET`, `PUT` and `DELETE /api/todos/{key}`, `POST /api/todos/{key}/complete` and
  `POST /api/todos/{key}/incomplete`

Auth is a Symfony session cookie (`HttpOnly`, `SameSite=Lax`); no token or user data is kept in `localStorage`. A
write with a foreign `Origin` gets 403 and a request body must be JSON (415), which covers CSRF without a token. Todo
requests may carry `X-User-Id`, the user the frontend has loaded; another user's session answers 409, so a tab never
writes as a user who logged in in another tab. Every error is `application/problem+json` (RFC 9457).

## Backend architecture

`backend/src` has two modules, `Todo` and `User`, and `Shared` for what both use. Each has four layers:

| Layer            | What it holds                                                                  | May use                            |
| ---------------- | ------------------------------------------------------------------------------ | ---------------------------------- |
| `Domain`         | entities, value objects (`TodoKey`, `UserId`), domain exceptions, repositories | `Domain`                           |
| `Application`    | commands and their handlers, queries, DTOs                                     | `Domain`, `Application`            |
| `Infrastructure` | Doctrine repositories, query handlers, the security user provider              | everything except `UI`             |
| `UI`             | controllers, request bodies, HTTP listeners                                    | everything except `Infrastructure` |

A module uses only itself and `Shared`; the one exception is that a todo belongs to the `User` entity.
`backend/tests/ArchitectureTest.php` checks these directions, and that the UI never uses a repository.

Writes and reads are separated (CQRS) on two synchronous Messenger buses:

- **Commands** go through `command.bus` and return nothing. Their handlers change entities through a repository, and the
  `doctrine_transaction` middleware flushes and commits; the row lock of the key counter lives in that transaction.
- **Queries** go through `query.bus`. Their handlers read with plain DBAL straight into DTOs, without the ORM, and
  `QueryBus::ask()` returns the result type of the query for PHPStan.
- A controller that writes sends the command and then answers with a query. Creating a todo reads it back by the id the
  controller generated, because its key is made inside the command.
- The `Todo` entity checks its own title and description; the request bodies check the same limits first, so the API
  reports each broken rule with its field.
- Domain exceptions know nothing about HTTP: `framework.exceptions` in `backend/config/packages/framework.yaml` maps
  them to statuses, and `ProblemExceptionListener` renders every error.

Deliberate shortcuts, each a trade of purity for less code:

- Entities carry their Doctrine mapping as attributes, and `User` implements Symfony's `UserInterface`. Mapping in XML
  would keep the domain free of the framework, at the cost of a second file for each entity.
- `Todo` relates to the `User` entity instead of holding only a `UserId`, so Doctrine knows the foreign key and its
  `ON DELETE CASCADE`.
- `RegisterUserHandler` uses Symfony's password hasher interface directly. A port of its own would be an interface with
  a single implementation.
- Query handlers live in `Infrastructure`, next to the database they read; the queries themselves are in `Application`.
- After registration the controller loads the new `User` entity through the firewall's user provider, because Symfony
  logs in an entity, not a DTO. It checks that the provider found the account it has just created.

## Development and tests

PHP and Composer run only in the backend container; the `Makefile` wraps the commands.

| Command            | What                                                                                                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `make up`          | `docker compose up -d --wait`: starts the stack and waits for a healthy backend                                                                                                            |
| `make dev`         | `make up`, then `npm start` in the foreground                                                                                                                                              |
| `make down`        | stops the stack, including the e2e backend                                                                                                                                                 |
| `make clean`       | stops the stack and deletes its volumes (both databases)                                                                                                                                   |
| `make test`        | PHPUnit, PHPStan, PHP CS Fixer (check only) and the OpenAPI check in the container, then `npm test`, `npm run lint`, `npm run format:check` and `npm run typecheck`                        |
| `make check`       | `make test` and `npm run build`                                                                                                                                                            |
| `make cs`          | PHP CS Fixer fixes the backend code                                                                                                                                                        |
| `make openapi`     | regenerates `backend/openapi.yaml`                                                                                                                                                         |
| `make e2e-backend` | recreates the e2e database `zentask_e2e` and starts `backend-e2e` on `BACKEND_E2E_PORT`                                                                                                    |
| `make e2e`         | Playwright tests in `tests/e2e/` on desktop and mobile against `backend-e2e`, with their own Vite on `FRONTEND_E2E_PORT`; one page `F=pages/login`, one story `G=@LOG-01`, stability `R=3` |

The frontend checks alone are `npm test`, `npm run lint`, `npm run format:check` and `npm run typecheck`.

- While `backend-e2e` runs, `docker compose` commands print "Found orphan containers" because the e2e backend lives in
  `docker-compose.e2e.yml`. It is a warning only; `make down` stops both backends.
- On Linux, files that the container creates in the bind-mounted `backend/vendor` and `backend/var` belong to root:
  `make clean` leaves them there and deleting them needs `sudo`.

What the tests cover:

- **Backend, PHPUnit** (`backend/tests`): functional tests of the success and error statuses of every endpoint, unit
  tests of the domain (`TodoKey`, `Todo`, `User`) without the database, and `ArchitectureTest` for the layers.
- **Frontend, Jest** (`src/utils/*.test.ts`): the pure helpers behind the pages: error messages, dates, initials and
  the sections of the todo list.
- **End to end, Playwright** (`tests/e2e/pages/<page>/`): what each page does, on desktop and mobile against its own
  backend. `<page>.stories.md` lists the behaviour as numbered stories (`LOG-01`), and each test carries its story ID.

## Notes

- **PostgreSQL**, because the key counter needs a row lock and an atomic first insert
  (`INSERT … ON CONFLICT DO NOTHING`). A user's row in `todo_key_counter` is created with their first todo and
  locked (`SELECT … FOR UPDATE`) in the transaction that creates each todo, so keys are sequential per user and a
  deleted todo's key is never handed out again.
- **Rate limits are local-only:** login uses Symfony's `login_throttling`: 5 failed attempts per minute per username
  and IP, and 25 per IP across all usernames. Every request reaches the backend from the same address (the Docker
  gateway, also through the Vite proxy), so the per-IP limit is one bucket for everybody: about 25 failed logins in a
  minute block every login for the rest of that minute. Registration has no limit, because a per-IP limit would be the
  same shared bucket and the end-to-end tests register a user in almost every test. That is acceptable while the backend
  listens only on `127.0.0.1`; a deployment behind a proxy needs `trusted_proxies` and a limiter on registration.
- **No Chakra UI:** an HTML comment in `prototype/index.html` asks for Chakra UI. I followed this README ("wire them
  into any styling solution you like"): the styled-components of each component import `src/theme/tokens.ts` directly,
  without a UI framework.
- **Working with AI:** I built this with Claude Code. `CLAUDE.md` loads `AGENTS.md` and this README, `REVIEW.md` holds
  the review rules for agents, and each checkout can run its own stack (see Configuration), so several agents work side
  by side. The `*.stories.md` files in `tests/e2e/` describe each page's behaviour for that workflow and the tests carry
  their story IDs; the check that keeps stories and tests in sync (`check.mjs`) is my own tool outside this repo.

# The assignment

> Quick Overview
> **The repository**
> A React scaffold built on Vite with TypeScript. There is no backend
> prepared — that's up to you.
>
> **The app**<br>
> This is what you will build: open `prototype/index.html` in your browser — a
> clickable preview with mocked data, handed over the same way our product team
> hands work to us.
>
> **Use of AI**
> We advise you to use AI tools (Claude, Copilot, Cursor, …) — we do, daily.
> But submit only code you own: in the interview you will extend this exact
> project live.

![Zentask](./src/assets/readme/banner.png)

## Backend

Build your own REST API. From scratch.

- **PHP is strongly advised** — it is our stack (Symfony welcome). If you
  really don't work with PHP, use your preferred technology.
- **Auth is cookie-based**: register, login, logout. No tokens in
  `localStorage`, CSRF protection is a bonus.
- **Todos belong to users**: full CRUD + complete/incomplete, and a user can
  only ever see or touch their own todos.
- **Each todo gets a Jira-like key** (e.g. `ZEN00001`): prefix and digit count
  are set in backend config. Keys are per user, sequential, unique and never
  reused. Generate them in application code: no DB auto-increment, sequences,
  triggers or stored procedures.
- **OpenAPI schema is a required deliverable**: document your API
  and tell us in the README where to find it.
- **Persistence is your choice** — pick something you can defend.
- **`docker compose up` must start your backend (and database)**. If we can't
  run it in 5 minutes, we can't review it.

## Frontend

Build it against your own API, matching the prototype in `prototype/index.html`.

1. Login and register pages
2. A todo list with all todos of the logged-in user
3. Each todo has a quick actions button revealing delete and complete
4. Clicking a todo opens the todo detail page
5. The detail shows the todo in full length, with edit, delete, and
   mark-as-completed actions

#### Technical requirements

- **Stateful fetching**: loading, error, and success states are handled.
- **Error handling**: failed requests surface to the user.
- **Component system**: basic building blocks (Button, Checkbox, Card…).
- **A tested utility function**: at least one utility covered with Jest.

#### Tooling

- Design tokens (colors, typography) live in `src/theme/tokens.ts` — wire them into any styling solution you like
- For unit testing, [Jest](https://jestjs.io/) is already installed
- Use our prettier, eslint, and typescript config for static testing
  `npm run lint`, `npm run format:check`, `npm run typecheck`

## Before you submit

Make sure every box ticks — on a clean machine, not just yours:

- [ ] `docker compose up` starts your backend — PHP or Node — together with its database
- [ ] `npm install`, then `npm start` runs the frontend (on `http://localhost:5173`) against it
- [ ] All tests pass: `npm test`
- [ ] Lint, formatting and types are clean: `npm run lint && npm run format:check && npm run typecheck`
- [ ] Your README explains the setup and where the OpenAPI schema lives

Feel free to update the README with any notes, feedback or comments.

**That's it! Good luck!**
