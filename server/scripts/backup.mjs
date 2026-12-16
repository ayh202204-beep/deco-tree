import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import Database from 'better-sqlite3';
import { config } from '../src/config.js';

// 在线热备份：使用 SQLite Online Backup API，WAL 模式下也不会拷到半截事务
const backupDir = path.join(path.dirname(config.dbPath), 'backups');
fs.mkdirSync(backupDir, { recursive: true });

const pad = (n) => String(n).padStart(2, '0');
const d = new Date();
const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
const dest = path.join(backupDir, `data-${stamp}.db`);

const db = new Database(config.dbPath, { readonly: true });
await db.backup(dest);
db.close();

const size = fs.statSync(dest).size;
console.log(`[backup] ${dest} (${(size / 1024).toFixed(1)} KB)`);

// 祝福配图也要备份：只备份 DB 会导致留言有记录但图片丢失
if (fs.existsSync(config.uploadDir)) {
  const uploadsDest = path.join(backupDir, `uploads-${stamp}.tar.gz`);
  try {
    execFileSync('tar', ['-czf', uploadsDest, '-C', path.dirname(config.uploadDir), 'uploads']);
    console.log(`[backup] ${uploadsDest}`);
  } catch (err) {
    console.warn('[backup] uploads backup failed:', err.message);
  }
}

// 各保留最近 14 份
const KEEP = 14;
for (const prefix of ['data-', 'uploads-']) {
  const files = fs
    .readdirSync(backupDir)
    .filter((f) => f.startsWith(prefix))
    .sort()
    .reverse();
  for (const f of files.slice(KEEP)) {
    fs.unlinkSync(path.join(backupDir, f));
    console.log(`[backup] removed old backup ${f}`);
  }
}
