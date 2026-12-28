#!/bin/bash
# Builds and deploys the Nextcloud app from this computer. Settings come from ../.env.deploy
# (not in git) or the environment. DRY_RUN=1 only shows what would change.
set -euo pipefail
cd "$(dirname "$0")"
if [ -f ../.env.deploy ]; then . ../.env.deploy; fi

SERVER="${NC_DEPLOY_SERVER:?Set NC_DEPLOY_SERVER, e.g. user@cloud.example.com}"
REMOTE_PATH="${NC_DEPLOY_PATH:-/var/www/nextcloud/apps/smartmeter_dashboard}"
OWNER="${NC_DEPLOY_OWNER:-www-data}"
SSH="ssh${DEPLOY_SSH_KEY:+ -i $DEPLOY_SSH_KEY}"

npm run build

rsync -rltv --delete ${DRY_RUN:+--dry-run} --chown="$OWNER:$OWNER" --chmod=D755,F644 \
  --exclude='node_modules' --exclude='.git' --exclude='.env' \
  -e "$SSH" ./ "$SERVER:$REMOTE_PATH/"
if [ -n "${DRY_RUN:-}" ]; then echo "Dry run: nothing changed."; exit 0; fi

echo "Deploy fertig."
