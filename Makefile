.PHONY: up down clean e2e-backend cs openapi test test-phpunit test-phpstan test-cs test-openapi test-frontend check

up:
	docker compose up -d --wait

# The main stack plus backend-e2e. With -f, docker compose skips docker-compose.override.yml (per-checkout ports),
# so it is listed here when present.
E2E_COMPOSE = docker compose -f docker-compose.yml $(if $(wildcard docker-compose.override.yml),-f docker-compose.override.yml) -f docker-compose.e2e.yml

down:
	$(E2E_COMPOSE) down

clean:
	$(E2E_COMPOSE) down -v

# Same as DATABASE_URL of backend-e2e in docker-compose.e2e.yml.
E2E_DATABASE_URL = 'postgresql://zentask:!ChangeMe!@database:5432/zentask_e2e?serverVersion=19&charset=utf8'

# Stops backend-e2e (its connections would block the drop), recreates its database and starts it again.
e2e-backend: up
	$(E2E_COMPOSE) stop backend-e2e
	$(E2E_COMPOSE) exec -T -e DATABASE_URL=$(E2E_DATABASE_URL) backend php bin/console doctrine:database:drop --force --if-exists --no-interaction
	$(E2E_COMPOSE) exec -T -e DATABASE_URL=$(E2E_DATABASE_URL) backend php bin/console doctrine:database:create --no-interaction
	$(E2E_COMPOSE) exec -T -e DATABASE_URL=$(E2E_DATABASE_URL) backend php bin/console doctrine:migrations:migrate --no-interaction --allow-no-migration
	$(E2E_COMPOSE) up -d --wait backend-e2e

cs: up
	docker compose exec -T backend vendor/bin/php-cs-fixer fix

openapi: up
	docker compose exec -T backend php bin/console nelmio:apidoc:dump --format=yaml > backend/openapi.yaml.tmp \
		&& mv backend/openapi.yaml.tmp backend/openapi.yaml \
		|| { rm -f backend/openapi.yaml.tmp; exit 1; }

test: test-phpunit test-phpstan test-cs test-openapi test-frontend

test-phpunit: up
	docker compose exec -T -e APP_ENV=test backend php bin/console doctrine:database:create --if-not-exists --no-interaction
	docker compose exec -T -e APP_ENV=test backend php bin/console doctrine:migrations:migrate --no-interaction --allow-no-migration
	docker compose exec -T backend php bin/phpunit

test-phpstan: up
	docker compose exec -T backend php bin/console cache:warmup
	docker compose exec -T backend vendor/bin/phpstan analyse --no-progress --memory-limit=1G

test-cs: up
	docker compose exec -T backend vendor/bin/php-cs-fixer fix --dry-run --diff

test-openapi: up
	docker compose exec -T backend php bin/console nelmio:apidoc:dump --format=yaml | diff -u backend/openapi.yaml - \
		|| { echo 'backend/openapi.yaml is out of date: run make openapi'; exit 1; }

test-frontend:
	npm test
	npm run lint
	npm run format:check
	npm run typecheck

check: test
	npm run build
