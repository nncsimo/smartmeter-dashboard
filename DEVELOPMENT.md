# Development and deployment

## Backend

Requires Node.js 20 or later.

```bash
cd backend
npm install
cp .env.example .env
node server.js        # http://localhost:3000
```

Set these in `.env` before the first start:

- `NODE_ENV=development`
- `JWT_SECRET`, `DATA_API_KEY` and `NC_APP_SECRET`: a separate random value for each, at least 32 characters:
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- `NEXTCLOUD_URL`: the URL of your Nextcloud instance (also the allowed CORS origin); the backend does not start without it
- `BUILDING_NAME`: optional, shown as email sender and in PDFs

The SQLite database `backend/smartmeter.db` is created on first start with three sample apartments. There are no default users: accounts are created on first login through Nextcloud.

SMTP settings are only needed to send reports, and `PI_*` only to edit the Pi configuration remotely.

## Nextcloud app

See [nextcloud_app/README.md](nextcloud_app/README.md).

## Collector

```bash
pip install requests
cp config.example.json config.json    # ignored by git
python3 smartmeter_collector.py --config config.json --verify   # check the configuration
python3 smartmeter_collector.py --config config.json --test     # read without sending
python3 smartmeter_collector.py --config config.json --once     # read and send once
```

The default log and cache paths need write access to `/var/log` and `/var/lib`. For local use, change them in `config.json`.

To send a reading without any hardware, first register a meter with the serial number `TASMOTA_101`:

```bash
curl -X POST http://localhost:3000/data/readings/batch \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $DATA_API_KEY" \
  -d '[{"serial_number":"TASMOTA_101","value":1234.5,"timestamp":"2025-01-01T12:00:00Z"}]'
```

## Raspberry Pi setup

The collector needs Python 3 with `requests`, plus `flask` for the optional configuration API, and [wmbusmeters](https://github.com/wmbusmeters/wmbusmeters) for the water meters.

1. Create the directories, owned by the user that runs the collector (`admin` in the service files):

   ```bash
   sudo apt install python3-requests python3-flask jq inotify-tools
   sudo install -d -o admin -g admin /opt/smartmeter /var/log/smartmeter /var/lib/smartmeter
   sudo install -d /var/log/wmbusmeters/meter_readings /etc/wmbusmeters.d
   ```

2. Copy `config.example.json` to `/opt/smartmeter/config.json` and enter the API address, key and meters.
3. Copy `wmbusmeters.conf` to `/etc/` and create one file per water meter in `/etc/wmbusmeters.d/`. `find_meter_ids.sh` lists the meters in range.

   ```
   name=Cold water apartment 2
   id=10000003
   key=NOKEY
   driver=evo868
   ```

4. Copy the `*.service` files to `/etc/systemd/system/`. Set `CONFIG_API_KEY` in `smartmeter-config-api.service`, or leave that file out.
5. Copy the scripts with `./deploy_pi.sh` from your computer, then enable the services on the Pi:

   ```bash
   sudo systemctl daemon-reload
   sudo systemctl enable --now wmbusmeters smartmeter-collector smartmeter-config-api
   ```

## Deployment

| Target | Command |
|---|---|
| Backend, from your computer | `DEPLOY_SERVER=user@server.example.com ./deploy_backend.sh` |
| Nextcloud app, from your computer | `cd nextcloud_app && NC_DEPLOY_SERVER=user@cloud.example.com ./deploy.sh` |
| Collector, from your computer | `PI_DEPLOY_SERVER=admin@raspberrypi ./deploy_pi.sh` |

Instead of typing the settings each time, put them in `.env.deploy` in the project root (ignored by git):

```bash
DEPLOY_SERVER=user@server.example.com
DEPLOY_PATH=/opt/smartmeter/backend
DEPLOY_OWNER=smartmeter
NC_DEPLOY_SERVER=user@cloud.example.com
NC_DEPLOY_PATH=/var/www/nextcloud/apps/smartmeter_dashboard
PI_DEPLOY_SERVER=admin@raspberrypi
PI_DEPLOY_SSH="tailscale ssh"   # optional, default: ssh
```

The backend and Nextcloud scripts use `rsync --delete`. `deploy_pi.sh` only replaces the collector scripts and leaves `config.json`, `wmbusmeters.conf` and the systemd units on the Pi untouched. Run each script with `DRY_RUN=1` first to see what would change.

`config_api.py` needs `CONFIG_API_KEY` (at least 32 characters) and does not start without it. It listens on port 5000 on all interfaces without TLS, so only expose it on a trusted network or VPN.

## Secrets

`.env`, `config.json` and database files are ignored by git. If a secret is ever committed, replace it: removing it from the history is not enough.
