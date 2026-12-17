import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(__dirname, '..');
export const PROJECT_ROOT = path.resolve(SERVER_ROOT, '..');

function parseUnlockTime(raw) {
  const fallback = '2026-12-24T20:00:00+08:00';
  const value = raw || fallback;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    console.warn(`[config] UNLOCK_TIME="${value}" 无法解析，回退到 ${fallback}`);
    return { date: new Date(fallback), raw: fallback };
  }
  return { date: d, raw: value };
}

const unlock = parseUnlockTime(process.env.UNLOCK_TIME);

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || '127.0.0.1',
  // 位于 Cloudflare Tunnel 之后，取 X-Forwarded-For 的第一跳作为真实 IP
  trustProxy: process.env.TRUST_PROXY === 'false' ? false : Number(process.env.TRUST_PROXY || 1),
  // Cloudflare Tunnel 会带上 CF-Connecting-IP（真实访客 IP）。服务只监听 127.0.0.1、
  // 只能经由 Tunnel 访问时它不可伪造；若改为直接对公网暴露，务必设为 false
  trustCfHeader: process.env.TRUST_CF_HEADER !== 'false',
  dbPath: process.env.DB_PATH
    ? path.resolve(SERVER_ROOT, process.env.DB_PATH)
    : path.join(SERVER_ROOT, 'data', 'data.db'),
  clientDist: process.env.CLIENT_DIST
    ? path.resolve(SERVER_ROOT, process.env.CLIENT_DIST)
    : path.join(PROJECT_ROOT, 'dist'),
  unlockTime: unlock.date,
  unlockTimeRaw: unlock.raw,
  uploadDir: path.join(SERVER_ROOT, 'data', 'uploads'),
  limits: {
    contentMax: 2000,
    senderNameMax: 12,
    ownerNameMax: 12,
    // 每页 15 个槽位，挂满自动开下一页；maxPages 封顶防止刷库
    slotCount: 15,
    maxPages: Math.max(1, Math.min(100, Number(process.env.MAX_PAGES || 20))),
    maxImages: 3,
    imageMaxBytes: 5 * 1024 * 1024,
    voiceMaxBytes: 5 * 1024 * 1024,
    voiceMaxSec: 30,
    promptMax: 60,
    songTitleMax: 60,
    songArtistMax: 40,
    songLyricMax: 200,
    replyMax: 200,
    postPerMinute: Number(process.env.RATE_POST_PER_MIN || 10),
    // 单 IP 每小时建树上限默认 8 棵：既不误伤宿舍/家庭同 Wi-Fi 好友，又能防止恶意脚本刷库
    createPerHour: Number(process.env.RATE_CREATE_PER_HOUR || 8),
    readPerMinute: Number(process.env.RATE_READ_PER_MIN || 60),
    missPer10Min: Number(process.env.RATE_MISS_PER_10MIN || 30),
  },
};
