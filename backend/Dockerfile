# Tags pinned to releases at least 7 days old; bump them together with the date check.
FROM dunglas/frankenphp:1.14.0-php8.5.13

RUN install-php-extensions pdo_pgsql zip @composer-2.11.3

ENV COMPOSER_ALLOW_SUPERUSER=1

COPY --chmod=755 docker-entrypoint.sh /usr/local/bin/docker-entrypoint

ENTRYPOINT ["docker-entrypoint"]
CMD ["frankenphp", "run", "--config", "/etc/frankenphp/Caddyfile", "--adapter", "caddyfile"]
