# smartmeter_dashboard — Nextcloud App

Native Nextcloud app (NC 32) for the smart meter dashboard: Vue 3 frontend with a small PHP part.

## Login flow

1. The user opens the app and is already logged in to Nextcloud.
2. `PageController` builds a payload with user ID, name, email, groups and timestamp, and signs it with HMAC-SHA256.
3. The Vue app exchanges it at `POST /auth/nc-app` for a JWT. The payload is valid for 60 seconds.
4. All further API calls use the JWT.

## Setup

### 1. Generate a shared secret

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 2. Configure the smartmeter backend

Add to `backend/.env`:
```
NC_APP_SECRET=<generated secret>
```

Restart the backend.

### 3. Configure Nextcloud

Add to `/var/www/nextcloud/config/config.php`:
```php
'smartmeter_nc_app_secret' => '<same secret>',
'smartmeter_api_url'       => 'https://smartmeter.example.com',  // default: /smartmeter-api on the Nextcloud host
'smartmeter_legal' => [                                          // shown on the legal page
    'name'           => 'WEG Musterhaus',
    'representative' => 'Max Mustermann',      // optional
    'street'         => 'Musterstraße 1',
    'city'           => '12345 Musterstadt',
    'phone'          => '+49 000 0000000',     // optional
    'email'          => 'verwaltung@example.com',
],
```

### 4. Build the frontend

```bash
npm install
npm run build
```

Build before copying the app to the server: `js/` and `css/` are not in git.

### 5. Install the app

```bash
# On the Nextcloud server:
cp -r nextcloud_app /var/www/nextcloud/apps/smartmeter_dashboard
cd /var/www/nextcloud
sudo -u www-data php occ app:enable smartmeter_dashboard
```

## Development

```bash
npm install
npm run dev   # watches src/ and rebuilds on change
```

Point your browser at `https://cloud.example.com/apps/smartmeter_dashboard`.
The backend API must be reachable from your browser (`NEXTCLOUD_URL` in the backend sets the allowed origin).

## Project structure

```
appinfo/           PHP app metadata and routes
lib/               PHP controllers
templates/         PHP HTML shell (mounts Vue app)
src/
  main.js          App entry — reads NC auth data, bootstraps Vue
  App.vue          Shell with Nextcloud navigation
  router/          Vue Router (hash mode)
  stores/auth.js   Pinia store — JWT, user, auth exchange
  composables/     useApi — authenticated fetch wrapper
  views/           Dashboard, AdminPanel, UserSettings
  components/      ReadingCard, ConsumptionChart
```
