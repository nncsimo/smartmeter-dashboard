<?php

declare(strict_types=1);

namespace OCA\SmartmeterDashboard\Controller;

use OCP\AppFramework\Controller;
use OCP\AppFramework\Http\ContentSecurityPolicy;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\IConfig;
use OCP\IRequest;
use OCP\IUserSession;

class PageController extends Controller {
    private IUserSession $userSession;
    private IConfig $config;

    public function __construct(
        string $appName,
        IRequest $request,
        IUserSession $userSession,
        IConfig $config
    ) {
        parent::__construct($appName, $request);
        $this->userSession = $userSession;
        $this->config = $config;
    }

    /**
     * Render the main app page. Generates a short-lived HMAC token so the
     * Vue frontend can exchange it for a JWT at the smartmeter backend without
     * any user interaction.
     *
     * @NoAdminRequired
     * @NoCSRFRequired
     */
    public function index(): TemplateResponse {
        $user = $this->userSession->getUser();
        $username = $user ? $user->getUID() : '';

        // Shared secret configured in config/config.php:
        //   'smartmeter_nc_app_secret' => '<same value as NC_APP_SECRET in backend .env>'
        $sharedSecret = $this->config->getSystemValue('smartmeter_nc_app_secret', '');

        // Smartmeter backend URL configured in config/config.php:
        //   'smartmeter_api_url' => 'https://smartmeter.example.com'
        $apiUrl = $this->config->getSystemValue('smartmeter_api_url', 'https://smartmeter.example.com');

        $timestamp = time();
        // HMAC over "username:timestamp" — the backend validates this with the same secret
        $token = hash_hmac('sha256', $username . ':' . $timestamp, $sharedSecret);

        $response = new TemplateResponse('smartmeter_dashboard', 'index', [
            'nc_username'      => $username,
            'nc_auth_token'    => $token,
            'nc_auth_timestamp'=> $timestamp,
            'api_url'          => $apiUrl,
        ]);

        // Nextcloud's default CSP only allows connect-src 'self'.
        // Whitelist the smartmeter backend so the Vue app can fetch from it.
        $policy = new ContentSecurityPolicy();
        $policy->addAllowedConnectDomain($apiUrl);
        $response->setContentSecurityPolicy($policy);

        return $response;
    }
}
