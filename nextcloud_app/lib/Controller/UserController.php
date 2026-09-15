<?php

declare(strict_types=1);

namespace OCA\SmartmeterDashboard\Controller;

use OCP\AppFramework\Controller;
use OCP\AppFramework\Http\JSONResponse;
use OCP\IRequest;
use OCP\IUserManager;

class UserController extends Controller {
    private IUserManager $userManager;

    public function __construct(
        string $appName,
        IRequest $request,
        IUserManager $userManager
    ) {
        parent::__construct($appName, $request);
        $this->userManager = $userManager;
    }

    /**
     * Look up display name + email for a set of Nextcloud user IDs.
     * Used by the Verwaltung "Benutzer" tab to show the Nextcloud email
     * address of the account a smartmeter user is mapped to.
     *
     * @NoAdminRequired
     */
    public function ncUsers(): JSONResponse {
        $uids = $this->request->getParam('uids', []);
        if (!is_array($uids)) {
            $uids = [$uids];
        }

        $result = [];
        foreach (array_unique($uids) as $uid) {
            if (!is_string($uid) || $uid === '') {
                continue;
            }
            $user = $this->userManager->get($uid);
            if ($user === null) {
                continue;
            }
            $result[$uid] = [
                'uid' => $uid,
                'displayName' => $user->getDisplayName(),
                'email' => $user->getEMailAddress(),
            ];
        }

        return new JSONResponse($result);
    }
}
