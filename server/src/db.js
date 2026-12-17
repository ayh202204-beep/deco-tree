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
    prompt TEXT NOT NULL DEFAULT '',
    theme TEXT NOT NULL DEFAULT 'aurora',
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
    paper TEXT NOT NULL DEFAULT 'kraft',
    song_title TEXT NOT NULL DEFAULT '',
    song_artist TEXT NOT NULL DEFAULT '',
    song_lyric TEXT NOT NULL DEFAULT '',
    voice_url TEXT NOT NULL DEFAULT '',
    from_tree TEXT NOT NULL DEFAULT '',
    receipt_token TEXT NOT NULL DEFAULT '',
    reaction TEXT NOT NULL DEFAULT '',
    reply TEXT NOT NULL DEFAULT '',
    replied_at TEXT,
    ip_address TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(tree_code, slot_index)
  );

  CREATE INDEX IF NOT EXISTS idx_messages_tree ON messages(tree_code);
`);

// 兼容旧库：早期版本缺少的列在启动时自动补上，无需手工迁移
// 曾经上线过的 is_public（公开祝福）已下线：老库里的列保留但不再读取
function ensureColumns(table, columns) {
  const existing = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name));
  for (const [name, ddl] of Object.entries(columns)) {
    if (!existing.has(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${ddl}`);
  }
}

ensureColumns('messages', {
  images: "TEXT NOT NULL DEFAULT '[]'",
  is_anonymous: 'INTEGER NOT NULL DEFAULT 0',
  paper: "TEXT NOT NULL DEFAULT 'kraft'",
  song_title: "TEXT NOT NULL DEFAULT ''",
  song_artist: "TEXT NOT NULL DEFAULT ''",
  song_lyric: "TEXT NOT NULL DEFAULT ''",
  voice_url: "TEXT NOT NULL DEFAULT ''",
  from_tree: "TEXT NOT NULL DEFAULT ''",
  receipt_token: "TEXT NOT NULL DEFAULT ''",
  reaction: "TEXT NOT NULL DEFAULT ''",
  reply: "TEXT NOT NULL DEFAULT ''",
  replied_at: 'TEXT',
});

ensureColumns('trees', {
  fail_count: 'INTEGER NOT NULL DEFAULT 0',
  locked_until: 'TEXT',
  prompt: "TEXT NOT NULL DEFAULT ''",
  theme: "TEXT NOT NULL DEFAULT 'aurora'",
});

// 回执令牌索引依赖迁移后的新列，必须放在 ensureColumns 之后
db.exec('CREATE INDEX IF NOT EXISTS idx_messages_receipt ON messages(receipt_token)');

export const stmts = {
  insertTree: db.prepare(`
    INSERT INTO trees (tree_code, owner_name, topper_type, passcode_hash, owner_token, prompt, theme)
    VALUES (@treeCode, @ownerName, @topperType, @passcodeHash, @ownerToken, @prompt, @theme)
  `),
  findTreeByCode: db.prepare('SELECT * FROM trees WHERE tree_code = ?'),
  treeCodeExists: db.prepare('SELECT 1 FROM trees WHERE tree_code = ?'),
  listMessages: db.prepare('SELECT * FROM messages WHERE tree_code = ? ORDER BY slot_index ASC'),
  countMessages: db.prepare('SELECT COUNT(*) AS n, COALESCE(MAX(slot_index), -1) AS maxSlot FROM messages WHERE tree_code = ?'),
  listAllMedia: db.prepare('SELECT images, voice_url FROM messages'),
  findMessageById: db.prepare('SELECT * FROM messages WHERE id = ? AND tree_code = ?'),
  findMessagesByReceipt: db.prepare(
    'SELECT * FROM messages WHERE tree_code = ? AND receipt_token IN (SELECT value FROM json_each(?))'
  ),
  insertMessage: db.prepare(`
    INSERT INTO messages
      (tree_code, slot_index, sender_name, ornament_type, content, images, is_anonymous,
       paper, song_title, song_artist, song_lyric, voice_url, from_tree, receipt_token, ip_address)
    VALUES
      (@treeCode, @slotIndex, @senderName, @ornamentType, @content, @images, @isAnonymous,
       @paper, @songTitle, @songArtist, @songLyric, @voiceUrl, @fromTree, @receiptToken, @ipAddress)
  `),
  deleteMessage: db.prepare('DELETE FROM messages WHERE id = ? AND tree_code = ?'),
  // 树主可改的四项外观/资料：昵称、树顶、提问、冬夜皮肤
  updateTreeLook: db.prepare('UPDATE trees SET owner_name = ?, topper_type = ?, prompt = ?, theme = ? WHERE tree_code = ?'),
  // 改口令时同步轮换 owner_token：旧 token 立即失效
  rotatePasscode: db.prepare(`
    UPDATE trees
    SET passcode_hash = ?, owner_token = ?, fail_count = 0, locked_until = NULL
    WHERE tree_code = ?
  `),
  recordVerifyFail: db.prepare('UPDATE trees SET fail_count = ?, locked_until = ? WHERE tree_code = ?'),
  resetVerifyFail: db.prepare('UPDATE trees SET fail_count = 0, locked_until = NULL WHERE tree_code = ?'),
  // 树主拆信后贴贴纸 / 写回信
  replyMessage: db.prepare(`
    UPDATE messages
    SET reaction = ?, reply = ?, replied_at = ?
    WHERE id = ? AND tree_code = ?
  `),
};

export function closeDb() {
  try {
    db.pragma('wal_checkpoint(TRUNCATE)');
    db.close();
  } catch {
    /* 进程退出阶段忽略 */
  }
}
