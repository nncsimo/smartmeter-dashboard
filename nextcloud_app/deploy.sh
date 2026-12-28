#!/bin/bash
set -e

SERVER="${NC_DEPLOY_SERVER:?Set NC_DEPLOY_SERVER, e.g. user@cloud.example.com}"
REMOTE_PATH="${NC_DEPLOY_PATH:-/var/www/nextcloud/apps/smartmeter_dashboard}"
SSH_KEY="${DEPLOY_SSH_KEY:-$HOME/.ssh/id_ed25519}"

npm run build

rsync -av --delete --exclude='node_modules' --exclude='.git' -e "ssh -i $SSH_KEY" ./ "$SERVER:$REMOTE_PATH/"

echo "Deploy fertig."
