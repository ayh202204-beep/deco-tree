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
