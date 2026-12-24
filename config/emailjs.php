<?php

return [
    'url' => 'https://api.emailjs.com/api/v1.0/email/send',
    'service_id' => env('EMAILJS_SERVICE_ID'),
    'template_reset' => env('EMAILJS_TEMPLATE_RESET'),
    'public_key' => env('EMAILJS_PUBLIC_KEY'),
    'minutes' => 15,
    'max_attempts' => 5,
];