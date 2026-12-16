import fs from 'node:fs';
import path from 'node:path';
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

// 只保留最近 14 份
const KEEP = 14;
const files = fs
  .readdirSync(backupDir)
  .filter((f) => /^data-\d{8}-\d{4}\.db$/.test(f))
  .sort()
  .reverse();
for (const f of files.slice(KEEP)) {
  fs.unlinkSync(path.join(backupDir, f));
  console.log(`[backup] removed old backup ${f}`);
}
