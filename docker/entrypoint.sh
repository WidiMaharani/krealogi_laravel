#!/bin/sh
set -e

# Pastikan Apache selalu mendengar di port 80
echo "Listen 80" > /etc/apache2/ports.conf

# Pastikan hak akses folder storage & cache Laravel aman
chown -R www-data:www-data /var/www/html/storage /var/www/html/bootstrap/cache /var/www/html/public/uploads 2>/dev/null || true

# Bersihkan dan cache ulang konfigurasi Laravel
php artisan config:clear
php artisan config:cache
php artisan route:cache
php artisan view:cache

# Jalankan Apache di foreground
exec apache2-foreground
