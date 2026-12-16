import crypto from 'node:crypto';
import { stmts } from './db.js';

/* ---------------- 口令哈希（scrypt，无第三方依赖） ---------------- */

const SCRYPT_KEYLEN = 32;

export function hashPasscode(passcode) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(passcode), salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPasscode(passcode, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expected] = parts;
  let actual;
  try {
    actual = crypto.scryptSync(String(passcode), salt, SCRYPT_KEYLEN).toString('hex');
  } catch {
    return false;
  }
  return safeEqual(actual, expected);
}

export function safeEqual(a, b) {
  const ba = Buffer.from(String(a ?? ''));
  const bb = Buffer.from(String(b ?? ''));
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

/* ---------------- Token / 树号 ---------------- */

export function generateOwnerToken() {
  return crypto.randomBytes(24).toString('base64url'); // 32 位不可猜测长 Token
}

/**
 * 生成不与现有树冲突的 6 位数字树号（100000~999999，避免前导零带来的口头沟通歧义）。
 */
export function generateTreeCode() {
  for (let i = 0; i < 30; i += 1) {
    const code = String(crypto.randomInt(100000, 1000000));
    if (!stmts.treeCodeExists.get(code)) return code;
  }
  // 极端情况（库里树接近百万）顺序扫描兜底
  for (let n = 100000; n < 1000000; n += 1) {
    if (!stmts.treeCodeExists.get(String(n))) return String(n);
  }
  throw new Error('树号已用尽');
}

/* ---------------- 输入清洗 ---------------- */

const HTML_TAG_RE = /<\/?[a-zA-Z!/][^>]*>/g;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/**
 * 文本清洗：
 * 1. 统一换行、去掉控制字符
 * 2. 反复剥离 HTML 标签（防 `<scr<script>ipt>` 这类嵌套绕过）
 * 3. 折叠多余空白、去首尾空白
 * 4. 按字符（而非 UTF-16 单元）截断，避免截坏 emoji
 */
export function sanitizeText(input, maxLength) {
  if (typeof input !== 'string') return '';
  let text = input.replace(/\r\n?/g, '\n').replace(CONTROL_CHARS_RE, '');
  let prev;
  do {
    prev = text;
    text = text.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
    text = text.replace(HTML_TAG_RE, '');
    text = text.replace(/<(script|style)\b[^>]*>[\s\S]*$/gi, '');
  } while (text !== prev);
  text = text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (maxLength && [...text].length > maxLength) {
    text = [...text].slice(0, maxLength).join('');
  }
  return text;
}

/** 昵称类单行文本：去换行、限长 */
export function sanitizeName(input, maxLength) {
  const cleaned = sanitizeText(typeof input === 'string' ? input.replace(/[\r\n]+/g, ' ') : '', maxLength);
  return cleaned.replace(/[@<>]/g, '');
}
