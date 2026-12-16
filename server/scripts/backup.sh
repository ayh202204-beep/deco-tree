#!/usr/bin/env bash
# 每日备份入口：优先用 sqlite3 CLI（.backup 在线备份），没装则回退到 better-sqlite3 的 backup API
set -euo pipefail
SERVER_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DB_FILE="${DB_PATH:-$SERVER_DIR/data/data.db}"
BACKUP_DIR="$SERVER_DIR/data/backups"
mkdir -p "$BACKUP_DIR"
STAMP="$(date +%Y%m%d-%H%M)"
OUT="$BACKUP_DIR/data-$STAMP.db"

if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "$DB_FILE" ".backup '$OUT'"
  echo "[backup] sqlite3 .backup -> $OUT"
  # 保留最近 14 份
  ls -1t "$BACKUP_DIR"/data-*.db 2>/dev/null | tail -n +15 | xargs -r rm -f
else
  cd "$SERVER_DIR" && node scripts/backup.mjs
fi

# 祝福配图也要备份：只备份 DB 会导致留言有记录但图片丢失
UPLOADS_DIR="$SERVER_DIR/data/uploads"
if [ -d "$UPLOADS_DIR" ]; then
  UPLOADS_OUT="$BACKUP_DIR/uploads-$STAMP.tar.gz"
  tar -czf "$UPLOADS_OUT" -C "$SERVER_DIR/data" uploads
  echo "[backup] uploads -> $UPLOADS_OUT"
  ls -1t "$BACKUP_DIR"/uploads-*.tar.gz 2>/dev/null | tail -n +15 | xargs -r rm -f
fi
