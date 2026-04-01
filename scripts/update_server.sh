#!/usr/bin/env bash
# Run this on the webserver to pull the latest changes and restart services.
# Usage: bash scripts/update_server.sh
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_DIR"

echo "==> Pulling latest changes..."
BEFORE=$(git rev-parse HEAD)
git pull origin main
AFTER=$(git rev-parse HEAD)

if [ "$BEFORE" = "$AFTER" ]; then
    echo "Already up to date."
    exit 0
fi

CHANGED=$(git diff --name-only "$BEFORE" "$AFTER")

# Reinstall backend deps if package.json changed
if echo "$CHANGED" | grep -q "^backend/package"; then
    echo "==> backend/package.json changed — running npm install..."
    cd "$REPO_DIR/backend" && npm install
fi

# Rebuild frontend if any frontend source changed
if echo "$CHANGED" | grep -q "^frontend/"; then
    echo "==> Frontend changed — rebuilding..."
    cd "$REPO_DIR/frontend"
    npm install
    npm run build
fi

cd "$REPO_DIR"

# Restart backend — detect pm2 vs systemd
echo "==> Restarting backend..."
if command -v pm2 &>/dev/null && pm2 list | grep -q smartmeter; then
    pm2 restart smartmeter
elif systemctl is-active --quiet smartmeter 2>/dev/null; then
    systemctl restart smartmeter
else
    echo "WARNING: Could not detect process manager. Restart the backend manually."
fi

echo "==> Done. Updated $(git rev-parse --short "$BEFORE")..$(git rev-parse --short "$AFTER")"
