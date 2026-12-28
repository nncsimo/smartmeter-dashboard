# Smartmeter Dashboard

Self-hosted sub-metering for a small apartment building. It collects heat, hot water and cold water readings from the meters, stores them centrally, and shows tenants, owners and administrators their consumption inside Nextcloud. Tenants can also receive a monthly report by email, as intended by § 6b of the German heating cost ordinance (HKVO).

> This repository is a sanitised copy of a system in real use. Addresses, domains, IPs and meter serial numbers are placeholders, throughout the history as well.

## Screenshots

<!--
To add a screenshot: save it under docs/screenshots/ with the file name below and replace
the matching "Screenshot to follow" text with the image line in the comment.
Use demo data only: no real names, addresses, meter numbers or consumption values.

![Dashboard with current readings](docs/screenshots/dashboard.png)
![Monthly comparison](docs/screenshots/monthly-comparison.png)
![Admin panel](docs/screenshots/admin-panel.png)
![Monthly email report](docs/screenshots/email-report.png)
-->

| Dashboard | Monthly comparison |
|---|---|
| *Screenshot to follow* | *Screenshot to follow* |

| Admin panel | Monthly email report |
|---|---|
| *Screenshot to follow* | *Screenshot to follow* |

## On-site setup

<!--
To add a photo: save it under docs/photos/ with the file name below and replace the
matching "Photo to follow" text with the image line in the comment.
Before committing, cover serial numbers, names and addresses, and remove the metadata,
which can contain the GPS location: exiftool -all= -overwrite_original docs/photos/*.jpg

![Raspberry Pi with wM-Bus USB receiver](docs/photos/raspberry-pi.jpg)
![Heat meter with Tasmota infrared reader](docs/photos/heat-meter.jpg)
![Water meters with wM-Bus radio](docs/photos/water-meters.jpg)
![Overview of the installation](docs/photos/overview.jpg)
-->

| Raspberry Pi with wM-Bus receiver | Heat meter with Tasmota reader |
|---|---|
| *Photo to follow* | *Photo to follow* |

| Water meters with wM-Bus radio | Overview of the installation |
|---|---|
| *Photo to follow* | *Photo to follow* |

## Architecture

```
 Raspberry Pi                      Server                         Nextcloud
┌──────────────────────┐   HTTPS  ┌─────────────────────┐  JWT   ┌──────────────────┐
│ smartmeter_collector │ ───────► │ backend/            │ ◄───── │ nextcloud_app/   │
│  Tasmota heat meters │  API key │ Express + SQLite    │  REST  │ Vue 3 + PHP      │
│  wM-Bus water meters │          │ PDF + email reports │        │ users and groups │
└──────────────────────┘          └─────────────────────┘        └──────────────────┘
```

1. `wmbusmeters` receives the radio telegrams of the water meters. The heat meters are read over HTTP through Tasmota devices.
2. The Python collector sends the readings in batches to the backend, identified by meter serial number. If a water meter has no new telegram, it falls back to the last cached value.
3. The backend stores the readings in SQLite and calculates daily, monthly and yearly consumption.
4. The Nextcloud app displays them. There is no separate login.

## Technical highlights

- **Single sign-on without a second user database.** The PHP part of the Nextcloud app signs a payload valid for 60 seconds with HMAC-SHA256. The backend verifies it in constant time and issues a JWT.
- **Roles from Nextcloud groups.** Role and apartments are derived from group membership at every login, and tenants only see the apartments assigned to them.
- **Unreliable radio data.** Water meters transmit irregularly, so the collector caches values and the reports distinguish zero consumption from missing readings.
- **Comparable figures.** Consumption is shown against the previous month, the previous year and a degree-day based reference value.

## Components

| Path | Purpose |
|---|---|
| `backend/` | REST API, reports and email (Node.js, Express, SQLite) |
| `nextcloud_app/` | User interface as a native Nextcloud app (Vue 3, PHP) |
| `smartmeter_collector.py` | Reads the meters on the Raspberry Pi |
| `config_api.py` | Optional API to edit the meter configuration on the Pi remotely |
| `wmbusmeters.conf`, `*.service`, `*.sh` for water meters | Raspberry Pi setup and monitoring |
| `nginx-config.conf`, `deploy_backend.sh`, `deploy_pi.sh` | Server setup and deployment |

## Getting started

See [DEVELOPMENT.md](DEVELOPMENT.md) for local setup and deployment, [nextcloud_app/README.md](nextcloud_app/README.md) for the Nextcloud app and [README_monitoring.md](README_monitoring.md) (German) for operating the Raspberry Pi.

## From development to production

`main` is always the version that runs in production. Changes are made on a branch and deployed from a computer to the server, never edited on the server itself. Settings and secrets stay outside the repository: `.env` for the backend, `config.php` for Nextcloud and `.env.deploy` for the deployment targets (see [DEVELOPMENT.md](DEVELOPMENT.md#deployment)).

**1. Create a branch**

```bash
git switch main && git pull
git switch -c my-change
```

**2. Develop and test** locally with demo data, as described in [DEVELOPMENT.md](DEVELOPMENT.md).

**3. Check for private data, commit and push**

```bash
git diff
git add <files>
git commit -m "Describe the change"
git push -u origin my-change
```

**4. Merge into `main`** through a pull request on GitHub, then update the local copy:

```bash
git switch main && git pull
```

**5. Back up the database** on the server, in the backend directory:

```bash
node -e "require('better-sqlite3')('smartmeter.db',{readonly:true}).backup('/root/backups/smartmeter-'+Date.now()+'.db').then(()=>console.log('Backup ok'))"
```

**6. Preview and deploy** only the parts that changed:

```bash
# Backend
DRY_RUN=1 ./deploy_backend.sh
./deploy_backend.sh

# Nextcloud app
(cd nextcloud_app && npm ci)
DRY_RUN=1 bash nextcloud_app/deploy.sh
bash nextcloud_app/deploy.sh

# Collector on the Raspberry Pi
DRY_RUN=1 ./deploy_pi.sh
./deploy_pi.sh
```

For every Nextcloud app release, raise the version in `nextcloud_app/appinfo/info.xml` first, otherwise browsers may keep the old script in their cache. Run `occ app:disable smartmeter_dashboard` before deploying and `occ app:enable smartmeter_dashboard` afterwards, so Nextcloud does not ask for an upgrade in between.

**7. Check** `GET /health`, open the app in a browser and look at the service log. After a collector deployment, `journalctl -u smartmeter-collector -n 30` on the Raspberry Pi should end with a successful transfer.

**8. Tag the release**

```bash
git tag v1.3.0
git push origin v1.3.0
```

**Rolling back:** check out the previous tag (`git switch --detach v1.2.0`), deploy it again and return with `git switch main`. Restore the database only if the data itself was damaged.

## Roles

| Role | Access |
|---|---|
| `admin` | All apartments, meter configuration, users, reports |
| `owner` | Assigned apartments in the app; some API list endpoints cover the whole building |
| `tenant` | Assigned apartments, optional monthly email report |

## API overview

| Endpoint | Purpose |
|---|---|
| `POST /auth/nc-app` | Exchange the signed Nextcloud payload for a JWT |
| `GET /api/my-apartments` | Apartments the current user can access |
| `GET /api/readings/:apartmentId/current` | Latest meter readings |
| `GET /api/consumption/:apartmentId/monthly` | Monthly consumption |
| `GET /api/export/pdf/:apartmentId/:year/:month` | Monthly report as PDF |
| `POST /data/readings/batch` | Submit readings (`X-API-Key` header) |
| `GET /health` | Health check |

A meter must be registered in the admin panel with its `serial_number` before the backend accepts readings for it. `initial_value` accounts for meters that do not start at zero.

With `NODE_ENV=production`, reports for the previous month are sent on the 1st of each month at 08:00 to tenants who have opted in.

## Limitations

The user interface, code comments and log messages are mostly in German. There is no automated test suite yet.

## License

[AGPL-3.0](LICENSE)
