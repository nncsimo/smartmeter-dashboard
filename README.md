# Smartmeter Dashboard

Web application for monitoring smart meter data (heat, hot water, cold water) across multiple apartments in a residential building.

## Architecture

```
┌─────────────────────────┐     HTTP      ┌──────────────────────┐
│  Raspberry Pi           │ ────────────► │  Backend (Node.js)   │
│  smartmeter_collector.py│  POST /data/  │  Express + SQLite    │
└─────────────────────────┘  readings/    └──────────┬───────────┘
         │                    batch                   │
   reads │                                      serves│ REST API
         │                                            │
  ┌──────▼──────────────┐               ┌────────────▼───────────┐
  │  Tasmota heat meters│               │  Frontend (React/Vite) │
  │  wMBus water meters │               │  Dashboard + Admin UI  │
  └─────────────────────┘               └────────────────────────┘
```

**Data flow:**
1. The Python collector (`smartmeter_collector.py`) runs on a Raspberry Pi every 12 hours
2. It reads heat meter values from Tasmota devices via HTTP and water meter values from wMBus telegram files
3. Readings are sent to the backend API using an API key and serial number for meter identification
4. The backend stores readings in SQLite and serves a REST API
5. Users access data via the React frontend

## Components

### Backend (`backend/`)

Node.js/Express server with SQLite database.

**Start:**
```bash
cd backend
npm install
cp .env.example .env   # fill in values
node server.js
```

**Required `.env` variables:**
| Variable | Description |
|----------|-------------|
| `PORT` | Server port (default: 3000) |
| `NODE_ENV` | `production` or `development` |
| `JWT_SECRET` | Random string, min 32 chars |
| `DATA_API_KEY` | API key for the data collector |
| `FRONTEND_URL` | Full URL of the frontend (for CORS) |
| `SMTP_*` | Email settings for consumption reports |
| `NEXTCLOUD_URL` | Optional: Nextcloud instance for OAuth2 login |
| `OAUTH_CLIENT_ID/SECRET/REDIRECT_URI` | Optional: OAuth2 credentials |

**Database** (`backend/smartmeter.db`) is created automatically on first start. Initial data includes 3 apartments and 5 default users (passwords must be changed on first login).

### Frontend (`frontend/`)

React + Vite single-page application. The pre-built `dist/` folder is served by Nginx in production.

**Development:**
```bash
cd frontend
npm install
npm run dev   # dev server at http://localhost:5173, proxies API to :3000
```

**Build:**
```bash
npm run build   # outputs to dist/
```

### Data Collector (`smartmeter_collector.py`)

Python script that reads meters and pushes data to the backend.

**Setup:**
```bash
pip install requests
cp config.example.json /opt/smartmeter/config.json   # fill in values
python smartmeter_collector.py --config /opt/smartmeter/config.json --verify
```

**Run modes:**
```bash
python smartmeter_collector.py --once               # single run
python smartmeter_collector.py --test               # collect without sending
python smartmeter_collector.py --verify             # check config only
python smartmeter_collector.py                      # continuous (interval from config)
```

**`config.json` structure:**
```json
{
  "api_url": "https://your-domain/data/readings/batch",
  "api_key": "your-data-api-key",
  "tasmota_devices": [
    {
      "name": "Heat Apartment 2",
      "ip": "192.168.1.101",
      "serial_number": "TASMOTA_101",
      "apartment_id": 2,
      "meter_type": "heat",
      "unit": "kWh"
    }
  ],
  "wmbus_meters": [
    {
      "meter_id": "10000003",
      "serial_number": "10000003",
      "apartment_id": 2,
      "type": "water_cold",
      "name": "Cold water Apartment 2"
    }
  ],
  "wmbus_readings_dir": "/var/log/wmbusmeters/meter_readings",
  "interval_minutes": 720
}
```

Each meter in the config must have a matching `serial_number` in the backend's `meters` database table.

## Deployment

### Server (Nginx + Node.js)

See `nginx-config.conf` for the reverse proxy configuration. The backend should be managed by a process manager (PM2 or systemd).

```nginx
# Nginx proxies /api, /auth, /data to localhost:3000
# Static frontend files served from /var/www/smartmeter/dist
```

### Raspberry Pi

Install the collector as a systemd service using `smartmeter-collector.service`.

```bash
sudo cp smartmeter-collector.service /etc/systemd/system/
sudo systemctl enable smartmeter-collector
sudo systemctl start smartmeter-collector
```

The wMBus daemon is configured via `wmbusmeters.conf` / `wmbusmeters.service`.

### Deployment scripts

- `scripts/update_server.sh` — push updated backend/frontend to the web server
- `scripts/update_pi.sh` — push updated collector to the Raspberry Pi

## User Roles

| Role | Access |
|------|--------|
| `admin` | Full access: all apartments, user management, meter config |
| `owner` | Read access to all apartments |
| `tenant` | Read access to their own apartment(s) only |

## API

Authentication uses JWT (Bearer token) for the main API and an API key (`X-API-Key` header) for data ingestion.

**Key endpoints:**
- `POST /auth/login` — username/password login
- `GET /api/apartments` — list apartments
- `GET /api/readings/:apartmentId/current` — latest meter readings
- `GET /api/consumption/:apartmentId` — daily consumption (last 30 days)
- `GET /api/consumption/:apartmentId/chart` — chart data with period auto-selection
- `GET /api/meters` — configured meters
- `POST /data/readings/batch` — ingest readings (API key required)
- `GET /health` — health check

## Meter Management

Meters are identified by `serial_number`. Before a meter can accept readings, it must be registered in the admin panel (`/api/meters` POST) with a unique `serial_number` matching what the collector sends.

The `initial_value` field compensates for meter reads that start from a non-zero value (e.g., when a meter is replaced mid-lease).

## Monthly Reports

When `NODE_ENV=production`, a cron job runs automatically at the end of each month to generate PDF consumption reports and email them to users who have opted in (`receive_consumption_reports = true`).

Reports can also be manually triggered from the admin panel.

## Monitoring

See `README_monitoring.md` for operational monitoring commands and troubleshooting guidance.
