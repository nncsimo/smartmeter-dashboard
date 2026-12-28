<?php

declare(strict_types=1);

return [
    'routes' => [
        ['name' => 'page#index', 'url' => '/', 'verb' => 'GET'],
        ['name' => 'members#members', 'url' => '/api/members', 'verb' => 'GET'],
    ],
];
