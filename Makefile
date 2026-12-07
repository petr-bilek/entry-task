.PHONY: up down clean test test-phpunit test-phpstan test-frontend check

up:
	docker compose up -d --wait

down:
	docker compose --profile e2e down

clean:
	docker compose --profile e2e down -v

test: test-phpunit test-phpstan test-frontend

test-phpunit: up
	docker compose exec -T -e APP_ENV=test backend php bin/console doctrine:database:create --if-not-exists --no-interaction
	docker compose exec -T -e APP_ENV=test backend php bin/console doctrine:migrations:migrate --no-interaction --allow-no-migration
	docker compose exec -T backend php bin/phpunit

test-phpstan: up
	docker compose exec -T backend php bin/console cache:warmup
	docker compose exec -T backend vendor/bin/phpstan analyse --no-progress --memory-limit=1G

test-frontend:
	npm test
	npm run lint
	npm run format:check
	npm run typecheck

check: test
	npm run build
