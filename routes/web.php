<?php

use App\Http\Controllers\ApiController;
use Illuminate\Support\Facades\Route;

// Alamat ini sama dengan yang dipakai data.js, jadi frontend tidak perlu diubah
Route::any('api/index.php', [ApiController::class, 'handle']);