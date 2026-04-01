#!/usr/bin/env bash
# Run this on the Raspberry Pi to pull the latest changes and restart the collector.
# Usage: bash scripts/update_pi.sh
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

echo "==> Restarting smartmeter-collector..."
sudo systemctl restart smartmeter-collector

echo "==> Done. Updated $(git rev-parse --short "$BEFORE")..$(git rev-parse --short "$AFTER")"
