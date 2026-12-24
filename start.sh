#!/bin/sh
set -e

# Railway memberi port lewat variabel PORT
PORT=${PORT:-80}
sed -i "s/Listen 80$/Listen ${PORT}/" /etc/apache2/ports.conf
sed -i "s/:80>/:${PORT}>/" /etc/apache2/sites-available/000-default.conf

php artisan config:clear || true
php artisan migrate --force || echo "Migrasi dilewati atau gagal, cek log"

exec apache2-foreground
