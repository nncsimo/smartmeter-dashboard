#!/bin/bash
set -e

SERVER="root@203.0.113.20"
REMOTE_PATH="/var/www/smartmeter/backend"
SSH_KEY="$HOME/.ssh/id_ed25519"

rsync -av --delete --exclude='node_modules' --exclude='.git' --exclude='*.db' --exclude='*.db-*' -e "ssh -i $SSH_KEY" ./backend/ "$SERVER:$REMOTE_PATH/"

ssh -i "$SSH_KEY" "$SERVER" "cd $REMOTE_PATH && npm install --production && systemctl restart smartmeter"

echo "Backend deployed und neu gestartet."
