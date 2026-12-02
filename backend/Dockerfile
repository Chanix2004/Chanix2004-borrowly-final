FROM php:8.3-cli

RUN apt-get update \
    && apt-get install -y --no-install-recommends git unzip libsqlite3-dev libzip-dev libonig-dev libxml2-dev \
    && docker-php-ext-install mbstring pdo_sqlite xml zip \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html
COPY composer.json composer.lock ./
COPY . .
RUN composer install --no-dev --prefer-dist --no-interaction --optimize-autoloader

RUN mkdir -p database storage/framework/cache storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && touch database/database.sqlite \
    && chmod -R ug+rwX storage bootstrap/cache database

ENV APP_ENV=production
ENV APP_DEBUG=false
EXPOSE 8000

CMD ["sh", "-c", "cp -n .env.example .env 2>/dev/null || true; if ! php -r '$key=getenv(\"APP_KEY\"); if (str_starts_with($key, \"base64:\")) { $key=base64_decode(substr($key, 7), true); } exit(in_array(strlen((string) $key), [16, 32], true) ? 0 : 1);'; then unset APP_KEY; fi; if [ -z \"${APP_KEY:-}\" ]; then php artisan key:generate --force; fi; php artisan migrate --seed --force; php artisan serve --host=0.0.0.0 --port=${PORT:-8000}"]
