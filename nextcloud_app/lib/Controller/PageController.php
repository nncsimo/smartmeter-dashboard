<?php

declare(strict_types=1);

namespace OCA\SmartmeterDashboard\Controller;

use OCP\AppFramework\Controller;
use OCP\AppFramework\Http\ContentSecurityPolicy;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\IConfig;
use OCP\IGroupManager;
use OCP\IRequest;
use OCP\IUserSession;

class PageController extends Controller {
    private IUserSession $userSession;
    private IConfig $config;
    private IGroupManager $groupManager;

    public function __construct(
        string $appName,
        IRequest $request,
        IUserSession $userSession,
        IConfig $config,
        IGroupManager $groupManager
    ) {
        parent::__construct($appName, $request);
        $this->userSession = $userSession;
        $this->config = $config;
        $this->groupManager = $groupManager;
    }

    /**
     * Render the main app page with a short-lived signed login payload.
     * The Vue frontend exchanges it for a JWT at the smartmeter backend
     * (POST /auth/nc-app). The backend derives role and apartments from the
     * Nextcloud groups in the payload, so Nextcloud is the only user directory.
     *
     * @NoAdminRequired
     * @NoCSRFRequired
     */
    public function index(): TemplateResponse {
        $user = $this->userSession->getUser();

        // Shared secret: 'smartmeter_nc_app_secret' in config.php = NC_APP_SECRET in backend .env
        $sharedSecret = (string)$this->config->getSystemValue('smartmeter_nc_app_secret', '');
        // Backend URL: 'smartmeter_api_url' in config.php
        $apiUrl = (string)$this->config->getSystemValue('smartmeter_api_url', 'https://cloud.example.com/smartmeter-api');

        $payload = '';
        $token = '';
        if ($user !== null) {
            $json = json_encode([
                'uid'    => $user->getUID(),
                'name'   => $user->getDisplayName(),
                'email'  => (string)($user->getEMailAddress() ?? ''),
                'groups' => array_values($this->groupManager->getUserGroupIds($user)),
                'ts'     => time(),
            ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            $payload = rtrim(strtr(base64_encode((string)$json), '+/', '-_'), '=');
            $token = hash_hmac('sha256', $payload, $sharedSecret);
        }

        $response = new TemplateResponse('smartmeter_dashboard', 'index', [
            'nc_auth_payload' => $payload,
            'nc_auth_token'   => $token,
            'api_url'         => $apiUrl,
        ]);

        // Allow the Vue app to reach the backend (same origin in production; kept for other setups)
        $policy = new ContentSecurityPolicy();
        $policy->addAllowedConnectDomain($apiUrl);
        $response->setContentSecurityPolicy($policy);

        return $response;
    }
}
