#!/bin/sh
set -e

# Only the web server prepares the app; `docker compose exec/run` commands skip it.
if [ "$1" = 'frankenphp' ]; then
    # backend/ is bind-mounted, so vendor/ follows composer.lock on every start (e.g. after a branch switch).
    if [ ! -f vendor/autoload.php ] || [ composer.lock -nt vendor/autoload.php ]; then
        composer install --no-interaction --no-progress
        # Composer leaves an unchanged autoload.php untouched; mark vendor/ as up to date with the lock.
        touch vendor/autoload.php
    fi

    php bin/console doctrine:database:create --if-not-exists --no-interaction
    php bin/console doctrine:migrations:migrate --no-interaction --allow-no-migration
fi

exec docker-php-entrypoint "$@"
