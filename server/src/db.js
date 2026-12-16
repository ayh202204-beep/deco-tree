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
    fail_count INTEGER NOT NULL DEFAULT 0,
    locked_until TEXT,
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
    ip_address TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(tree_code, slot_index)
  );

  CREATE INDEX IF NOT EXISTS idx_messages_tree ON messages(tree_code);
`);

// 兼容旧库：早期版本没有 images / is_anonymous 列，启动时自动补上
// 曾经上线过的 is_public（公开祝福）已下线：老库里的列保留但不再读取，历史公开祝福自动恢复为仅树主可见
{
  const messageCols = db.prepare('PRAGMA table_info(messages)').all();
  const messageNames = new Set(messageCols.map((c) => c.name));
  if (!messageNames.has('images')) {
    db.exec(`ALTER TABLE messages ADD COLUMN images TEXT NOT NULL DEFAULT '[]'`);
  }
  if (!messageNames.has('is_anonymous')) {
    db.exec("ALTER TABLE messages ADD COLUMN is_anonymous INTEGER NOT NULL DEFAULT 0");
  }

  const treeCols = db.prepare('PRAGMA table_info(trees)').all();
  const treeNames = new Set(treeCols.map((c) => c.name));
  if (!treeNames.has('fail_count')) {
    db.exec('ALTER TABLE trees ADD COLUMN fail_count INTEGER NOT NULL DEFAULT 0');
  }
  if (!treeNames.has('locked_until')) {
    db.exec('ALTER TABLE trees ADD COLUMN locked_until TEXT');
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
           is_anonymous, created_at
    FROM messages WHERE tree_code = ? ORDER BY slot_index ASC
  `),
  listAllImages: db.prepare('SELECT images FROM messages'),
  findMessageById: db.prepare('SELECT id, tree_code, images FROM messages WHERE id = ? AND tree_code = ?'),
  insertMessage: db.prepare(`
    INSERT INTO messages
      (tree_code, slot_index, sender_name, ornament_type, content, images, is_anonymous, ip_address)
    VALUES
      (@treeCode, @slotIndex, @senderName, @ornamentType, @content, @images, @isAnonymous, @ipAddress)
  `),
  deleteMessage: db.prepare('DELETE FROM messages WHERE id = ? AND tree_code = ?'),
  updateTreeTopper: db.prepare('UPDATE trees SET topper_type = ? WHERE tree_code = ?'),
  // 改口令时同步轮换 owner_token：旧 token 立即失效
  rotatePasscode: db.prepare(`
    UPDATE trees
    SET passcode_hash = ?, owner_token = ?, fail_count = 0, locked_until = NULL
    WHERE tree_code = ?
  `),
  recordVerifyFail: db.prepare('UPDATE trees SET fail_count = ?, locked_until = ? WHERE tree_code = ?'),
  resetVerifyFail: db.prepare('UPDATE trees SET fail_count = 0, locked_until = NULL WHERE tree_code = ?'),
};

export function closeDb() {
  try {
    db.pragma('wal_checkpoint(TRUNCATE)');
    db.close();
  } catch {
    /* 进程退出阶段忽略 */
  }
}
