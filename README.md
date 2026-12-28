# Smartmeter Dashboard

Self-hosted sub-metering for a small apartment building. It collects heat, hot water and cold water readings from the meters, stores them centrally, and shows tenants, owners and administrators their consumption inside Nextcloud. Tenants can also receive a monthly report by email, as intended by § 6b of the German heating cost ordinance (HKVO).

> This repository is a sanitised copy of a system in real use. Addresses, domains, IPs and meter serial numbers are placeholders, throughout the history as well.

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
| `wmbusmeters.conf`, `*.service`, `install.sh` | Raspberry Pi setup |
| `nginx-config.conf`, `deploy_backend.sh`, `scripts/` | Server setup and deployment |

## Getting started

See [DEVELOPMENT.md](DEVELOPMENT.md) for local setup and deployment, [nextcloud_app/README.md](nextcloud_app/README.md) for the Nextcloud app and [README_monitoring.md](README_monitoring.md) (German) for operating the Raspberry Pi.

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
