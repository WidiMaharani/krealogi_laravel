FROM php:8.2-apache

# Ekstensi PHP yang dibutuhkan Laravel + MySQL, serta tool untuk Composer
RUN apt-get update \
 && apt-get install -y --no-install-recommends git unzip libonig-dev \
 && docker-php-ext-install pdo_mysql mbstring bcmath opcache \
 && a2enmod rewrite \
 && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

# Install dependency PHP lebih dulu agar layer ini di-cache Docker
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --no-progress --no-scripts --prefer-dist --optimize-autoloader

# Salin seluruh kode aplikasi
COPY . .

RUN composer dump-autoload --optimize --no-dev \
 && cp docker/apache-vhost.conf /etc/apache2/sites-available/000-default.conf \
 && cp docker/entrypoint.sh /usr/local/bin/entrypoint.sh \
 && chmod +x /usr/local/bin/entrypoint.sh \
 && mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache public/uploads/proofs public/uploads/services \
 && chown -R www-data:www-data storage bootstrap/cache public/uploads

ENV APP_ENV=production \
    APP_DEBUG=false \
    LOG_CHANNEL=stderr

EXPOSE 80

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
