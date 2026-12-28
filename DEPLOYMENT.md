# Deployment

How a change gets from a development branch to the live system.

## Updating the live version

`main` is always the version that runs in production. Changes are made on a branch and deployed from a computer to the server, never edited on the server itself. Settings and secrets stay outside the repository: `.env` for the backend, `config.php` for Nextcloud and `.env.deploy` for the deployment targets (see [Deployment settings](#deployment-settings)).

**1. Create a branch**

```bash
git switch main && git pull
git switch -c my-change
```

**2. Develop and test** locally with demo data, as described in [DEVELOPMENT.md](DEVELOPMENT.md).

**3. Check for private data, commit and push**

```bash
git diff
git add <files>
git commit -m "Describe the change"
git push -u origin my-change
```

**4. Merge into `main`** through a pull request on GitHub, then update the local copy:

```bash
git switch main && git pull
```

**5. Back up the database** on the server, in the backend directory:

```bash
node -e "require('better-sqlite3')('smartmeter.db',{readonly:true}).backup('/root/backups/smartmeter-'+Date.now()+'.db').then(()=>console.log('Backup ok'))"
```

**6. Preview and deploy** only the parts that changed:

```bash
# Backend
DRY_RUN=1 ./deploy_backend.sh
./deploy_backend.sh

# Nextcloud app
(cd nextcloud_app && npm ci)
DRY_RUN=1 bash nextcloud_app/deploy.sh
bash nextcloud_app/deploy.sh

# Collector on the Raspberry Pi
DRY_RUN=1 ./deploy_pi.sh
./deploy_pi.sh
```

For every Nextcloud app release, raise the version in `nextcloud_app/appinfo/info.xml` first, otherwise browsers may keep the old script in their cache. Run `occ app:disable smartmeter_dashboard` before deploying and `occ app:enable smartmeter_dashboard` afterwards, so Nextcloud does not ask for an upgrade in between.

**7. Check** `GET /health`, open the app in a browser and look at the service log. After a collector deployment, `journalctl -u smartmeter-collector -n 30` on the Raspberry Pi should end with a successful transfer.

**8. Tag the release**

```bash
git tag v1.3.0
git push origin v1.3.0
```

**Rolling back:** check out the previous tag (`git switch --detach v1.2.0`), deploy it again and return with `git switch main`. Restore the database only if the data itself was damaged.

## Deployment settings

| Target | Command |
|---|---|
| Backend, from your computer | `DEPLOY_SERVER=user@server.example.com ./deploy_backend.sh` |
| Nextcloud app, from your computer | `cd nextcloud_app && NC_DEPLOY_SERVER=user@cloud.example.com ./deploy.sh` |
| Collector, from your computer | `PI_DEPLOY_SERVER=admin@raspberrypi ./deploy_pi.sh` |

Instead of typing the settings each time, put them in `.env.deploy` in the project root (ignored by git):

```bash
DEPLOY_SERVER=user@server.example.com
DEPLOY_PATH=/opt/smartmeter/backend
DEPLOY_OWNER=smartmeter
NC_DEPLOY_SERVER=user@cloud.example.com
NC_DEPLOY_PATH=/var/www/nextcloud/apps/smartmeter_dashboard
PI_DEPLOY_SERVER=admin@raspberrypi
PI_DEPLOY_SSH="tailscale ssh"   # optional, default: ssh
```

The backend and Nextcloud scripts use `rsync --delete`. `deploy_pi.sh` only replaces the collector scripts and leaves `config.json`, `wmbusmeters.conf` and the systemd units on the Pi untouched. Run each script with `DRY_RUN=1` first to see what would change.
