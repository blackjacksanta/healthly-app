#!/usr/bin/env bash
# Automated PostgreSQL backup script for PuenKhumKal (Dokploy / Docker Compose)
# Usage:
#   DATABASE_URL="postgresql://..." ./scripts/backup-db.sh
# Cron example (daily at 03:00 Asia/Bangkok):
#   0 3 * * * cd /path/to/healthy-app && ./scripts/backup-db.sh >> /var/log/puenkhumkal-backup.log 2>&1

set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date +"%Y%m%d_%H%M%S")"
OUT_FILE="${BACKUP_DIR}/puenkhumkal_${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"

if [ -n "${DATABASE_URL:-}" ]; then
  pg_dump "${DATABASE_URL}" | gzip > "${OUT_FILE}"
elif command -v docker >/dev/null 2>&1; then
  CONTAINER="${DB_CONTAINER:-healthy-db}"
  DB_USER="${POSTGRES_USER:-postgres}"
  DB_NAME="${POSTGRES_DB:-healthy_app}"
  docker exec "${CONTAINER}" pg_dump -U "${DB_USER}" "${DB_NAME}" | gzip > "${OUT_FILE}"
else
  echo "ERROR: Set DATABASE_URL or install docker with DB_CONTAINER set." >&2
  exit 1
fi

# Delete backups older than RETENTION_DAYS
find "${BACKUP_DIR}" -name "puenkhumkal_*.sql.gz" -type f -mtime +"${RETENTION_DAYS}" -delete

echo "[$(date -Iseconds)] Backup saved to ${OUT_FILE} ($(du -h "${OUT_FILE}" | cut -f1))"
