#!/bin/bash
set -e

SERVER="${DEPLOY_SERVER:?Set DEPLOY_SERVER, e.g. user@server.example.com}"
REMOTE_PATH="${DEPLOY_PATH:-/var/www/smartmeter/backend}"
SERVICE="${DEPLOY_SERVICE:-smartmeter}"
SSH_KEY="${DEPLOY_SSH_KEY:-$HOME/.ssh/id_ed25519}"

# .env is managed on the server and must never be overwritten/deleted by deploy.
# --chown forces files to land owned by the service user (www-data); without it,
# rsync -a preserves the local uid (1000), making the backend dir unwritable for
# www-data and breaking SQLite writes (SQLITE_READONLY_DIRECTORY).
rsync -av --delete --chown=www-data:www-data \
  --exclude='node_modules' --exclude='.git' --exclude='.env' \
  --exclude='*.db' --exclude='*.db-*' \
  -e "ssh -i $SSH_KEY" ./backend/ "$SERVER:$REMOTE_PATH/"

ssh -i "$SSH_KEY" "$SERVER" "bash -lc 'cd $REMOTE_PATH && npm install --production && systemctl restart $SERVICE'"

echo "Backend deployed und neu gestartet."
