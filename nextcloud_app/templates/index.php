<?php

declare(strict_types=1);

/** @var array $_ */

script('smartmeter_dashboard', 'smartmeter-main');
style('smartmeter_dashboard', 'smartmeter-main');
?>

<div id="app"
     data-nc-username="<?php echo p($_['nc_username']); ?>"
     data-nc-auth-token="<?php echo p($_['nc_auth_token']); ?>"
     data-nc-auth-timestamp="<?php echo p($_['nc_auth_timestamp']); ?>"
     data-api-url="<?php echo p($_['api_url']); ?>">
</div>
