#!/bin/bash
set -e

SERVER="root@203.0.113.20"
REMOTE_PATH="/var/www/nextcloud/apps/smartmeter_dashboard"
SSH_KEY="$HOME/.ssh/id_ed25519"

npm run build

rsync -av --delete --exclude='node_modules' --exclude='.git' -e "ssh -i $SSH_KEY" ./ "$SERVER:$REMOTE_PATH/"

echo "Deploy fertig."
