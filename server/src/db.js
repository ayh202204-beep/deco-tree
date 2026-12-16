import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { config } from './config.js';

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });

export const db = new Database(config.dbPath);

// WAL：读写并发更好，进程被杀也不易损坏数据文件
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

db.exec(`
  CREATE TABLE IF NOT EXISTS trees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tree_code TEXT UNIQUE NOT NULL,
    owner_name TEXT NOT NULL,
    topper_type TEXT DEFAULT 'snowman',
    passcode_hash TEXT NOT NULL,
    owner_token TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tree_code TEXT NOT NULL REFERENCES trees(tree_code) ON DELETE CASCADE,
    slot_index INTEGER NOT NULL,
    sender_name TEXT NOT NULL,
    ornament_type TEXT NOT NULL,
    content TEXT NOT NULL,
    ip_address TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(tree_code, slot_index)
  );

  CREATE INDEX IF NOT EXISTS idx_messages_tree ON messages(tree_code);
`);

export const stmts = {
  insertTree: db.prepare(`
    INSERT INTO trees (tree_code, owner_name, topper_type, passcode_hash, owner_token)
    VALUES (@treeCode, @ownerName, @topperType, @passcodeHash, @ownerToken)
  `),
  findTreeByCode: db.prepare('SELECT * FROM trees WHERE tree_code = ?'),
  treeCodeExists: db.prepare('SELECT 1 FROM trees WHERE tree_code = ?'),
  listMessages: db.prepare(`
    SELECT id, tree_code, slot_index, sender_name, ornament_type, content, created_at
    FROM messages WHERE tree_code = ? ORDER BY slot_index ASC
  `),
  findMessageById: db.prepare('SELECT id, tree_code FROM messages WHERE id = ? AND tree_code = ?'),
  insertMessage: db.prepare(`
    INSERT INTO messages (tree_code, slot_index, sender_name, ornament_type, content, ip_address)
    VALUES (@treeCode, @slotIndex, @senderName, @ornamentType, @content, @ipAddress)
  `),
  deleteMessage: db.prepare('DELETE FROM messages WHERE id = ? AND tree_code = ?'),
};

export function closeDb() {
  try {
    db.pragma('wal_checkpoint(TRUNCATE)');
    db.close();
  } catch {
    /* 进程退出阶段忽略 */
  }
}
