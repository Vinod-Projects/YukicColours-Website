#!/bin/sh
# Daily backup of the visitor count. Runs on the server from /etc/cron.d/yukicolours-backup.
# Makes a safe copy while the counter is running, checks it can be opened, and keeps the
# last 30 daily copies in /docker/yukicolours/backups.
#
# To restore a day (replace the date):
#   cd /docker/yukicolours && docker compose stop visits
#   gunzip -c backups/visits-2027-01-31.db.gz > /tmp/visits.db
#   docker run --rm -v yukicolours_visits:/data -v /tmp/visits.db:/new.db:ro node:24-alpine \
#     sh -c 'rm -f /data/visits.db-wal /data/visits.db-shm && cp /new.db /data/visits.db'
#   docker compose start visits
set -eu
umask 077
cd /docker/yukicolours
mkdir -p backups
TODAY=$(TZ=Asia/Kolkata date +%F)
NEW=backups/.new.db
rm -f "$NEW" "$NEW.gz"
trap 'rm -f "$NEW" "$NEW.gz"' EXIT
docker volume inspect yukicolours_visits > /dev/null # or docker would quietly make an empty one
COUNT=$(docker run --rm --network none -v yukicolours_visits:/data -v /docker/yukicolours/backups:/out node:24-alpine node --no-warnings -e '
  const { DatabaseSync } = require("node:sqlite");
  new DatabaseSync("/data/visits.db").exec("VACUUM INTO \x27/out/.new.db\x27");
  const copy = new DatabaseSync("/out/.new.db", { readOnly: true });
  if (copy.prepare("PRAGMA integrity_check").get().integrity_check !== "ok") throw new Error("The copy is damaged");
  console.log(copy.prepare("SELECT COUNT(*) n FROM visits").get().n);')
gzip "$NEW"
gzip -t "$NEW.gz"
mv "$NEW.gz" "backups/visits-$TODAY.db.gz"
# Only files this script made, and only after a good new backup
ls -1 backups/visits-????-??-??.db.gz | sort | head -n -30 | xargs -r rm -f --
echo "$(TZ=Asia/Kolkata date '+%F %T') saved visits-$TODAY.db.gz with $COUNT rows"
