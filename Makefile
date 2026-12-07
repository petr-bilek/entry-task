.PHONY: up down clean cs openapi test test-phpunit test-phpstan test-cs test-openapi test-frontend check

up:
	docker compose up -d --wait

down:
	docker compose --profile e2e down

clean:
	docker compose --profile e2e down -v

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
