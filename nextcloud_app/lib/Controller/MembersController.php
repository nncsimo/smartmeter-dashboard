<?php

declare(strict_types=1);

namespace OCA\SmartmeterDashboard\Controller;

use OCP\AppFramework\Controller;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\JSONResponse;
use OCP\IConfig;
use OCP\IGroupManager;
use OCP\IRequest;

/**
 * Server-to-server endpoint for the smartmeter backend (monthly reports).
 * Returns the current members of the requested groups (name, email, enabled,
 * relevant group IDs). Not usable from the browser: the request must be signed
 * with the shared secret 'smartmeter_nc_app_secret':
 *   sig = HMAC-SHA256("members:<ts>:<groups>", secret), |now - ts| <= 60 s
 */
class MembersController extends Controller {
    private IConfig $config;
    private IGroupManager $groupManager;

    public function __construct(
        string $appName,
        IRequest $request,
        IConfig $config,
        IGroupManager $groupManager
    ) {
        parent::__construct($appName, $request);
        $this->config = $config;
        $this->groupManager = $groupManager;
    }

    /**
     * @PublicPage
     * @NoCSRFRequired
     */
    public function members(string $ts = '', string $groups = '', string $sig = ''): JSONResponse {
        $secret = (string)$this->config->getSystemValue('smartmeter_nc_app_secret', '');
        $now = time();
        if ($secret === '' || !ctype_digit($ts) || abs($now - (int)$ts) > 60
            || !hash_equals(hash_hmac('sha256', 'members:' . $ts . ':' . $groups, $secret), $sig)) {
            return new JSONResponse(['error' => 'forbidden'], Http::STATUS_FORBIDDEN);
        }

        $wanted = array_values(array_filter(array_map('trim', explode(',', $groups)), 'strlen'));
        $members = [];
        foreach ($wanted as $gid) {
            $group = $this->groupManager->get($gid);
            if ($group === null) {
                continue;
            }
            foreach ($group->getUsers() as $user) {
                $uid = $user->getUID();
                if (!isset($members[$uid])) {
                    $members[$uid] = [
                        'uid'     => $uid,
                        'name'    => $user->getDisplayName(),
                        'email'   => (string)($user->getEMailAddress() ?? ''),
                        'enabled' => $user->isEnabled(),
                        'groups'  => array_values(array_intersect(
                            $this->groupManager->getUserGroupIds($user), $wanted)),
                    ];
                }
            }
        }

        return new JSONResponse(['members' => (object)$members]);
    }
}
