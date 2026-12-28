#!/bin/bash
# Deploys the backend from this computer. Settings come from .env.deploy (not in git)
# or the environment. DRY_RUN=1 only shows what would change.
set -euo pipefail
cd "$(dirname "$0")"
if [ -f .env.deploy ]; then . ./.env.deploy; fi

SERVER="${DEPLOY_SERVER:?Set DEPLOY_SERVER, e.g. user@server.example.com}"
REMOTE_PATH="${DEPLOY_PATH:-/var/www/smartmeter/backend}"
OWNER="${DEPLOY_OWNER:-www-data}"
SERVICE="${DEPLOY_SERVICE:-smartmeter}"
SSH="ssh${DEPLOY_SSH_KEY:+ -i $DEPLOY_SSH_KEY}"

# .env, databases and local one-off scripts exist only on the server and must never be
# overwritten or deleted. --chown keeps the directory writable for the service user;
# otherwise SQLite fails with SQLITE_READONLY_DIRECTORY.
rsync -rlptv --delete ${DRY_RUN:+--dry-run} --chown="$OWNER:$OWNER" \
  --exclude='node_modules' --exclude='.git' --exclude='.env' \
  --exclude='*.db' --exclude='*.db-*' --exclude='scripts/create_*.js' \
  -e "$SSH" ./backend/ "$SERVER:$REMOTE_PATH/"
if [ -n "${DRY_RUN:-}" ]; then echo "Dry run: nothing changed."; exit 0; fi

$SSH "$SERVER" "set -e; cd '$REMOTE_PATH'; npm ci --omit=dev; chown -R '$OWNER:$OWNER' node_modules; systemctl restart '$SERVICE'; sleep 3; systemctl is-active '$SERVICE'"

echo "Backend deployed und neu gestartet."
