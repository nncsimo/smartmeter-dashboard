<?php

declare(strict_types=1);

return [
    'routes' => [
        ['name' => 'page#index', 'url' => '/', 'verb' => 'GET'],
        ['name' => 'user#nc_users', 'url' => '/api/nc-users', 'verb' => 'GET'],
    ],
];
