#!/bin/sh
set -e

cd /var/www/html

# Railway memberi port lewat variabel PORT; Apache harus mendengarkan di port itu
PORT="${PORT:-80}"
sed -i "s/^Listen 80$/Listen ${PORT}/" /etc/apache2/ports.conf
sed -i "s/<VirtualHost \*:80>/<VirtualHost *:${PORT}>/" /etc/apache2/sites-available/000-default.conf

# Volume (jika dipasang) bisa kosong dan milik root; pastikan folder ada dan bisa ditulis
mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs \
         bootstrap/cache public/uploads/proofs public/uploads/services
chown -R www-data:www-data storage bootstrap/cache public/uploads

# Hanya menjalankan migrasi yang belum tercatat (sessions).
# Tabel lain sudah diimpor dari krealogi_railway.sql sebelum deploy pertama.
php artisan migrate --force

php artisan config:cache
php artisan route:cache
php artisan view:cache

exec apache2-foreground
