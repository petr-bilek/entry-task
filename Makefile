.PHONY: up down clean test test-phpunit test-phpstan test-frontend check

# Prerequisite of every target. In a git worktree only, create .env once with its own stack name and shifted
# ports, so several checkouts can run side by side. An existing .env is never touched.
.env:
	@if [ "$$(git rev-parse --git-dir)" != "$$(git rev-parse --git-common-dir)" ]; then \
		name=$$(basename "$$PWD"); name=$$(printf '%s' "$${name#entry-task-}" | tr 'A-Z' 'a-z' | tr -c 'a-z0-9_-' '-'); \
		offset=$$(( $$(printf '%s' "$$name" | cksum | cut -d ' ' -f 1) % 100 + 1 )); \
		while nc -z 127.0.0.1 $$((8080 + offset)) || nc -z 127.0.0.1 $$((5173 + offset)) \
			|| nc -z 127.0.0.1 $$((8280 + offset)) || nc -z 127.0.0.1 $$((5373 + offset)); do \
			offset=$$((offset + 1)); \
		done; \
		printf 'COMPOSE_PROJECT_NAME=zentask-%s\nBACKEND_PORT=%s\nFRONTEND_PORT=%s\nBACKEND_E2E_PORT=%s\nFRONTEND_E2E_PORT=%s\n' \
			"$$name" $$((8080 + offset)) $$((5173 + offset)) $$((8280 + offset)) $$((5373 + offset)) > .env; \
		echo "Created .env for stack zentask-$$name (port offset +$$offset)"; \
	fi

up: .env
	docker compose up -d --wait

down: .env
	docker compose --profile e2e down

clean: .env
	docker compose --profile e2e down -v

test: test-phpunit test-phpstan test-frontend

test-phpunit: up
	docker compose exec -T -e APP_ENV=test backend php bin/console doctrine:database:create --if-not-exists --no-interaction
	docker compose exec -T -e APP_ENV=test backend php bin/console doctrine:migrations:migrate --no-interaction --allow-no-migration
	docker compose exec -T backend php bin/phpunit

test-phpstan: up
	docker compose exec -T backend php bin/console cache:warmup
	docker compose exec -T backend vendor/bin/phpstan analyse --no-progress --memory-limit=1G

test-frontend: .env
	npm test
	npm run lint
	npm run format:check
	npm run typecheck

check: test
	npm run build
