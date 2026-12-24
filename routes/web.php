<?php

use App\Http\Controllers\ApiController;
use Illuminate\Support\Facades\Route;

// Halaman utama (/)
Route::get('/', function () {
    $indexPath = public_path('index.html');

    if (file_exists($indexPath)) {
        return response()->file($indexPath);
    }

    return view('welcome');
});

// Alamat ini sama dengan yang dipakai data.js, jadi frontend tidak perlu diubah
Route::any('api/index.php', [ApiController::class, 'handle']);
