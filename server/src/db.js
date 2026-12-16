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
    images TEXT NOT NULL DEFAULT '[]',
    is_anonymous INTEGER NOT NULL DEFAULT 0,
    is_public INTEGER NOT NULL DEFAULT 0,
    ip_address TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(tree_code, slot_index)
  );

  CREATE INDEX IF NOT EXISTS idx_messages_tree ON messages(tree_code);
`);

// 兼容旧库：早期版本没有 images / is_anonymous / is_public 列，启动时自动补上
{
  const cols = db.prepare('PRAGMA table_info(messages)').all();
  const names = new Set(cols.map((c) => c.name));
  if (!names.has('images')) {
    db.exec(`ALTER TABLE messages ADD COLUMN images TEXT NOT NULL DEFAULT '[]'`);
  }
  if (!names.has('is_anonymous')) {
    db.exec('ALTER TABLE messages ADD COLUMN is_anonymous INTEGER NOT NULL DEFAULT 0');
  }
  if (!names.has('is_public')) {
    db.exec('ALTER TABLE messages ADD COLUMN is_public INTEGER NOT NULL DEFAULT 0');
  }
}

export const stmts = {
  insertTree: db.prepare(`
    INSERT INTO trees (tree_code, owner_name, topper_type, passcode_hash, owner_token)
    VALUES (@treeCode, @ownerName, @topperType, @passcodeHash, @ownerToken)
  `),
  findTreeByCode: db.prepare('SELECT * FROM trees WHERE tree_code = ?'),
  treeCodeExists: db.prepare('SELECT 1 FROM trees WHERE tree_code = ?'),
  listMessages: db.prepare(`
    SELECT id, tree_code, slot_index, sender_name, ornament_type, content, images,
           is_anonymous, is_public, created_at
    FROM messages WHERE tree_code = ? ORDER BY slot_index ASC
  `),
  findMessageById: db.prepare('SELECT id, tree_code, images FROM messages WHERE id = ? AND tree_code = ?'),
  insertMessage: db.prepare(`
    INSERT INTO messages
      (tree_code, slot_index, sender_name, ornament_type, content, images, is_anonymous, is_public, ip_address)
    VALUES
      (@treeCode, @slotIndex, @senderName, @ornamentType, @content, @images, @isAnonymous, @isPublic, @ipAddress)
  `),
  deleteMessage: db.prepare('DELETE FROM messages WHERE id = ? AND tree_code = ?'),
  updateTreeTopper: db.prepare('UPDATE trees SET topper_type = ? WHERE tree_code = ?'),
  updateTreePasscode: db.prepare('UPDATE trees SET passcode_hash = ? WHERE tree_code = ?'),
};

export function closeDb() {
  try {
    db.pragma('wal_checkpoint(TRUNCATE)');
    db.close();
  } catch {
    /* 进程退出阶段忽略 */
  }
}
