#!/usr/bin/env bash
set -euo pipefail
BACKUP_DIR="${BACKUP_DIR:-./backups}"
mkdir -p "$BACKUP_DIR"
STAMP="$(date +%Y%m%d_%H%M%S)"
if [[ "${DATABASE_URL:-}" == postgres://* || "${DATABASE_URL:-}" == postgresql://* ]]; then
  pg_dump "$DATABASE_URL" | gzip > "$BACKUP_DIR/akarhub_${STAMP}.sql.gz"
else
  DB_PATH="${DJANGO_DB_PATH:-./db.sqlite3}"
  cp "$DB_PATH" "$BACKUP_DIR/akarhub_${STAMP}.sqlite3"
fi
if [[ -d "./media" ]]; then tar -czf "$BACKUP_DIR/media_${STAMP}.tar.gz" ./media; fi
find "$BACKUP_DIR" -type f -mtime +14 -delete
echo "Backup created in $BACKUP_DIR"
