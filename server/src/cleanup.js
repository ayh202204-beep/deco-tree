import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { stmts } from './db.js';

// 图片与语音都走同一套随机文件名，只是扩展名不同
const UPLOAD_FILE_RE = /^[a-f0-9]{32}\.(jpg|png|webp|gif|webm|m4a|ogg)$/;

/**
 * 清理"上传了但最终没有提交留言"的孤儿图片 / 语音。
 * 规则：文件名符合上传命名、未被任何留言引用、且超过 maxAgeMs 未修改。
 * 返回删除数量。
 */
export function cleanupUploads({ maxAgeMs = 24 * 60 * 60 * 1000, now = Date.now() } = {}) {
  const referenced = new Set();
  for (const row of stmts.listAllMedia.all()) {
    try {
      const arr = JSON.parse(row.images || '[]');
      if (Array.isArray(arr)) {
        for (const url of arr) referenced.add(path.basename(String(url)));
      }
    } catch {
      /* 忽略坏数据 */
    }
    if (row.voice_url) referenced.add(path.basename(row.voice_url));
  }

  if (!fs.existsSync(config.uploadDir)) return 0;
  const cutoff = now - maxAgeMs;
  let removed = 0;
  for (const name of fs.readdirSync(config.uploadDir)) {
    if (!UPLOAD_FILE_RE.test(name) || referenced.has(name)) continue;
    const filePath = path.join(config.uploadDir, name);
    try {
      const stat = fs.statSync(filePath);
      if (stat.mtimeMs < cutoff) {
        fs.unlinkSync(filePath);
        removed += 1;
      }
    } catch {
      /* 文件可能已被删除，忽略 */
    }
  }
  return removed;
}
