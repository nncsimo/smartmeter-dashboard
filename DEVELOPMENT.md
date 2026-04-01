# Development Guide

## Project Structure

```
smartmeter_dashboard/
  backend/          Node.js/Express API + SQLite
  frontend/         React/Vite dashboard
  pi/               Python collector script
  nginx-config.conf
```

---

## Part 1: Local Development Setup

### 1. Backend

```bash
cd backend
cp .env.example .env
```

Edit `.env`:
- Set `NODE_ENV=development`
- Set `FRONTEND_URL=http://localhost:5173`
- Generate a `JWT_SECRET`: `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`
- Set `DATA_API_KEY` to any string ≥32 chars — you'll need this same value in `pi/config.json`
- SMTP fields are optional locally (email features will just fail gracefully)

```bash
npm install
node server.js
# Backend runs on http://localhost:3000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
# Frontend runs on http://localhost:5173
# Proxies /api, /auth, /data to localhost:3000 automatically (vite.config.js)
```

### 3. Pi Script

```bash
cd pi
cp config.example.json config.json
```

Edit `config.json`:
- `api_url`: already set to `http://localhost:3000/data/readings/batch`
- `api_key`: paste the same value you set as `DATA_API_KEY` in `backend/.env`
- `wmbus.enabled`: keep `false` locally (no wmbusmeters hardware)
- Log/cache paths point to `/tmp/smartmeter_test/` — they'll be created automatically

**Run modes:**

```bash
# Collect data but do NOT send to API (safe, shows what would be sent)
python3 smartmeter_collector.py --config config.json --test

# Collect AND send to your local backend (requires backend running + Tasmota devices reachable)
python3 smartmeter_collector.py --config config.json --once

# Send fake readings manually to test the API endpoint without hardware:
curl -X POST http://localhost:3000/data/readings/batch \
  -H "Content-Type: application/json" \
  -H "X-API-Key: YOUR_DATA_API_KEY" \
  -d '[{"serial_number":"TASMOTA_102","value":1234.5,"timestamp":"2025-01-01T12:00:00Z"}]'
```

> Note: Tasmota readings will fail locally (devices are on the home LAN, not your dev machine).
> `--test` mode will show errors for them but still works for testing the API submission path with `--once`.

---

## Part 2: Pushing Changes to GitHub

```bash
cd /path/to/smartmeter_dashboard

# Check what changed
git status
git diff

# Stage and commit (be specific — avoid git add .)
git add backend/some-file.js frontend/src/components/Foo.jsx pi/smartmeter_collector.py
git commit -m "describe your change"

# Push
git push origin main
```

Never `git add .` blindly — check `git status` first to make sure no `.env`, `*.db`,
or `pi/config.json` files sneak in.

---

## Part 3: Deploying to the Webserver

```bash
ssh root@<server-host>

cd /var/www/smartmeter
git pull origin main

# If backend dependencies changed (package.json was modified):
cd backend && npm install

# Restart the backend process:
pm2 restart smartmeter        # if PM2
# or
systemctl restart smartmeter  # if systemd service
```

To check which process manager is in use: `pm2 list` or `systemctl status smartmeter`.

If frontend files changed, rebuild:

```bash
cd /var/www/smartmeter/frontend
npm install
npm run build
# dist/ is served by the backend — no further copy needed
```

---

## Part 4: Deploying to the Raspberry Pi

```bash
ssh pi@<raspberry-pi-ip>

# Find the script location if unsure:
# find / -name smartmeter_collector.py 2>/dev/null

cd /opt/smartmeter
git pull origin main

# config.json is NOT in git, so it is untouched by the pull
# Restart the collector service:
sudo systemctl restart smartmeter-collector
```

---

## Quick Reference

| Task | Command |
|---|---|
| Start local backend | `cd backend && node server.js` |
| Start local frontend | `cd frontend && npm run dev` |
| Test Pi script (no send) | `cd pi && python3 smartmeter_collector.py --config config.json --test` |
| Deploy to server | `ssh …` → `git pull` → `pm2 restart smartmeter` |
| Deploy to Pi | `ssh pi@…` → `git pull` → `sudo systemctl restart smartmeter-collector` |

---

## Security Notes

- `backend/.env`, `pi/config.json`, and `*.db` files are gitignored — never commit them.
- `backend/.env.example` and `pi/config.example.json` are safe templates with placeholder values.
- If credentials are ever accidentally committed, rotate them immediately and rewrite git history.
