#!/bin/bash
# Deploys the collector to the Raspberry Pi from this computer. Settings come from
# .env.deploy (not in git) or the environment. DRY_RUN=1 only shows what would change.
set -euo pipefail
cd "$(dirname "$0")"
if [ -f .env.deploy ]; then . ./.env.deploy; fi

SERVER="${PI_DEPLOY_SERVER:?Set PI_DEPLOY_SERVER, e.g. admin@raspberrypi}"
REMOTE_PATH="${PI_DEPLOY_PATH:-/opt/smartmeter}"
SSH="${PI_DEPLOY_SSH:-ssh}"   # e.g. "tailscale ssh"

# Only these files are replaced. config.json, wmbusmeters.conf and the systemd units
# hold local settings and stay as they are on the Pi.
FILES=(smartmeter_collector.py config_api.py find_meter_ids.sh
       monitor_water_meters.sh watch_telegrams.sh)

python3 - smartmeter_collector.py config_api.py <<'PY'
import ast, sys
for name in sys.argv[1:]:
    ast.parse(open(name, encoding="utf-8").read(), name)
PY

echo "Changed files:"
sha256sum "${FILES[@]}" | $SSH "$SERVER" "cd '$REMOTE_PATH' && LC_ALL=C sha256sum -c - 2>/dev/null | grep -v ': OK\$' || echo '  none'"
if [ -n "${DRY_RUN:-}" ]; then echo "Dry run: nothing changed."; exit 0; fi

tar -cf - --owner=0 --group=0 "${FILES[@]}" | $SSH "$SERVER" "tar -xf - --no-same-owner -C '$REMOTE_PATH'"

# The configuration API is optional and only restarted if it is installed.
# With a terminal, -t lets sudo on the Pi ask for the password if it needs one.
TTY=""
if [ -t 0 ]; then TTY="-t"; fi
$SSH "$SERVER" $TTY "set -e
  services=smartmeter-collector
  if systemctl cat smartmeter-config-api >/dev/null 2>&1; then services=\"\$services smartmeter-config-api\"; fi
  if [ \"\$(systemctl is-enabled smartmeter-collector 2>/dev/null)\" != enabled ]; then echo 'Services not set up yet: files copied only.'; exit 0; fi
  sudo systemctl restart \$services
  sleep 5
  systemctl is-active \$services"

echo "Collector deployed."
