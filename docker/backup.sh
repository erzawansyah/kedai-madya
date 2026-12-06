#!/bin/sh
# Host-side backup for Kedai Madya: database snapshot + uploads, kept for KEEP_DAYS days.
# Run from the folder that holds docker-compose.yml, e.g. via cron:
#   15 3 * * * cd /srv/madya/web && sh docker/backup.sh >> /var/log/madya-backup.log 2>&1
set -eu

BACKUP_DIR="${BACKUP_DIR:-/srv/backup/madya}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%Y%m%d-%H%M%S)"
TARGET="$BACKUP_DIR/$STAMP"

mkdir -p "$TARGET"

# 1. Consistent SQLite copy made inside the running container (VACUUM INTO, WAL-safe).
docker compose exec -T web node /app/docker/backup.mjs "/app/data/backups/madya-$STAMP.db" >/dev/null
docker compose cp "web:/app/data/backups/madya-$STAMP.db" "$TARGET/madya.db"
docker compose exec -T web rm -f "/app/data/backups/madya-$STAMP.db"

# 2. Uploaded media (images). Streamed as a tarball so file ownership does not matter.
docker compose exec -T web tar -C /app/data -czf - uploads > "$TARGET/uploads.tar.gz"

# 3. Drop backups older than KEEP_DAYS.
find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -mtime +"$KEEP_DAYS" -exec rm -rf {} +

echo "[madya] backup ok: $TARGET"
