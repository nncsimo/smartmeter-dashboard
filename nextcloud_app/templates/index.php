<?php

declare(strict_types=1);

/** @var array $_ */

script('smartmeter_dashboard', 'smartmeter-main');
style('smartmeter_dashboard', 'smartmeter-main');
?>

<div id="app"
     data-nc-auth-payload="<?php echo p($_['nc_auth_payload']); ?>"
     data-nc-auth-token="<?php echo p($_['nc_auth_token']); ?>"
     data-api-url="<?php echo p($_['api_url']); ?>"
     data-legal="<?php echo p($_['legal']); ?>">
</div>
