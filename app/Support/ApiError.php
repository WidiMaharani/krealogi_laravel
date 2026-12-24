<?php

namespace App\Support;

use RuntimeException;

class ApiError extends RuntimeException
{
    public function __construct(string $message, int $status = 400)
    {
        parent::__construct($message, $status);
    }
}