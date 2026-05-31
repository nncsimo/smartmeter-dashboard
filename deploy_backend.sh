#!/bin/bash
set -e

# Real backend host is 203.0.113.10 (NOT the Nextcloud host 203.0.113.20).
SERVER="root@203.0.113.10"
REMOTE_PATH="/var/www/smartmeter/backend"
SERVICE="smartmeter"
SSH_KEY="$HOME/.ssh/id_ed25519"

# .env is managed on the server and must never be overwritten/deleted by deploy.
rsync -av --delete \
  --exclude='node_modules' --exclude='.git' --exclude='.env' \
  --exclude='*.db' --exclude='*.db-*' \
  -e "ssh -i $SSH_KEY" ./backend/ "$SERVER:$REMOTE_PATH/"

ssh -i "$SSH_KEY" "$SERVER" "bash -lc 'cd $REMOTE_PATH && npm install --production && systemctl restart $SERVICE'"

echo "Backend deployed und neu gestartet."
