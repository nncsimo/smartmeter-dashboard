# smartmeter_dashboard — Nextcloud App

Native Nextcloud app (NC 32+) for the Musterhaus smart meter dashboard.
Runs alongside the standalone app at `smartmeter.example.com`.

## Architecture

```
cloud.example.com/apps/smartmeter_dashboard   ← this Nextcloud app (PHP + Vue 3)
         │
         │  POST /auth/nc-app  (HMAC bridge, no user interaction)
         ▼
smartmeter.example.com  ← existing Node.js backend (unchanged DB/logic)
```

Auth flow:
1. User opens the app inside Nextcloud — already logged in as NC user.
2. PHP `PageController` generates a short-lived HMAC token (`username:timestamp` signed with shared secret).
3. Vue app exchanges the token at `POST /auth/nc-app` for a smartmeter JWT.
4. All subsequent API calls use that JWT.

## Setup
I e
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
'smartmeter_api_url'       => 'https://smartmeter.example.com',
```

### 4. Install the app

```bash
# On the Nextcloud server:
cp -r smartmeter_dashboard_nc /var/www/nextcloud/apps/smartmeter_dashboard
cd /var/www/nextcloud
sudo -u www-data php occ app:enable smartmeter_dashboard
```

### 5. Build the frontend

```bash
npm install
npm run build
```

Commit the built `js/` and `css/` directories, or build on the server directly.

## Development

```bash
npm install
npm run dev   # watches src/ and rebuilds on change
```

Point your browser at `https://cloud.example.com/apps/smartmeter_dashboard`.
The backend API must be reachable from your browser (CORS already updated).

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

## What's new vs the standalone app

This repo is where new features are developed first. Changes are ported back
to the standalone app as needed. Current differences: none yet (initial scaffold).
