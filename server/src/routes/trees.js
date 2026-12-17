import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { Router } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import multer from 'multer';
import { config } from '../config.js';
import { db, stmts } from '../db.js';
import {
  generateOwnerToken,
  generateTreeCode,
  hashPasscode,
  safeEqual,
  sanitizeName,
  sanitizeText,
  verifyPasscode,
} from '../security.js';

export const TOPPER_TYPES = ['snowman', 'star', 'angel', 'reindeer', 'hat', 'santa', 'mrs_claus', 'elf', 'bell', 'moon'];
export const ORNAMENT_TYPES = [
  'ball',
  'snowflake',
  'gift',
  'gingerbread',
  'glove',
  'mistletoe',
  'ribbon',
  'xmas_tree',
  'santa',
  'mrs_claus',
  'snowman',
  'deer',
  'elf',
  'angel',
  'candle',
  'bell',
  'sock',
  'sled',
  'sparkler',
  'crown',
  'moon',
  'meteor',
  'sparkle',
  'rainbow',
  'rocket',
  'balloon',
  'party',
  'heart',
  'loveletter',
  'gem',
  'crystalball',
  'cocoa',
  'lollipop',
  'doughnut',
  'cookie',
  'cupcake',
  'unicorn',
  'pig',
  'secret',
  'teddy',
  'penguin',
  'polarbear',
  'cat',
  'dog',
  'fox',
  'panda',
  'koala',
  'owl',
  'frog',
  'butterfly',
  'rose',
  'sunflower',
];
// 冬夜皮肤 / 信纸主题 / 树主回应贴纸（与前端 lib/themes.js、lib/papers.js 保持一致）
export const THEME_TYPES = ['aurora', 'hearth', 'dusk'];
export const PAPER_TYPES = ['kraft', 'snow', 'plaid', 'polaroid'];
export const REACTION_TYPES = ['tears', 'laugh', 'hug', 'heart', 'warm', 'wow', 'cry', 'thanks', 'party'];

const TREE_CODE_RE = /^\d{6}$/;
const PASSCODE_RE = /^\d{4,6}$/;
const RECEIPT_RE = /^[a-f0-9]{32}$/;

export const treesRouter = Router();

/* ---------------- 限流器 ---------------- */

// 真实客户端 IP：走 Cloudflare Tunnel 时 req.ip 往往是 127.0.0.1 / cloudflared 的地址，
// 全站会被识别成同一个 IP 一起被限流。优先取 CF-Connecting-IP，再退回 trust proxy 解析的 IP。
export function getClientIp(req) {
  if (config.trustCfHeader) {
    const cf = String(req.headers['cf-connecting-ip'] || '').trim();
    if (cf && net.isIP(cf)) return cf;
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

// IPv6 按 /56 归并，避免同一用户轮换地址绕过限流
const clientKey = (req) => {
  const ip = getClientIp(req);
  return net.isIP(ip) ? ipKeyGenerator(ip) : ip;
};

const limiter = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: clientKey,
    handler: json429(message),
  });

const json429 = (message) => (req, res) => {
  res.status(429).json({ ok: false, error: message });
};

// 挂祝福：单 IP 每分钟 N 次
const postMessageLimiter = limiter(60 * 1000, config.limits.postPerMinute, '挂得太快啦，歇一会儿再试～');
// 建树：单 IP 每小时最多 N 棵，避免刷库
const createTreeLimiter = limiter(60 * 60 * 1000, config.limits.createPerHour, '创建的树太多啦，稍后再来试试');
// 口令校验：防暴力枚举
const verifyLimiter = limiter(10 * 60 * 1000, 10, '尝试次数过多，请 10 分钟后再试');
// 媒体上传：单 IP 每 10 分钟最多 20 个
const uploadLimiter = limiter(10 * 60 * 1000, 20, '传得太快啦，歇一会儿再试～');
// 回执查询：只持有者自己会查，给个宽松的上限防撞库
const receiptLimiter = limiter(60 * 1000, 60, '查询太频繁，稍后再试');
// 查树限流：正常 20 秒静默轮询仅 3 次/分，60 次/分不误伤正常用户，同时挡住高频扫号
const readTreeLimiter = limiter(60 * 1000, config.limits.readPerMinute, '访问太频繁，歇一会儿再试～');
// 404 空号探测限流：只对查不到树（404）计数，彻底防批量枚举 6 位树号
const treeMissLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: config.limits.missPer10Min,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: clientKey,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (req, res) => res.statusCode !== 404,
  handler: json429('查询不存在的树号次数过多，请 10 分钟后再试'),
});

fs.mkdirSync(config.uploadDir, { recursive: true });

/* ---------------- 媒体上传：图片 / 语音 ---------------- */

const IMAGE_MIME_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};
// MediaRecorder 在各浏览器上的产出：Chrome webm、Safari mp4、Firefox ogg
const AUDIO_MIME_EXT = {
  'audio/webm': '.webm',
  'audio/webm;codecs=opus': '.webm',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/ogg': '.ogg',
  'application/ogg': '.ogg',
};

const ALLOWED_UPLOAD_MIME = { ...IMAGE_MIME_EXT, ...AUDIO_MIME_EXT };

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.limits.voiceMaxBytes, files: 1 },
  fileFilter: (req, file, cb) => {
    const isVoice = req.query.kind === 'voice';
    const table = isVoice ? AUDIO_MIME_EXT : IMAGE_MIME_EXT;
    if (!table[file.mimetype]) {
      return cb(
        Object.assign(new Error(isVoice ? '语音只支持 webm / m4a / ogg 格式' : '只支持 jpg / png / webp / gif 图片'), {
          statusCode: 400,
        })
      );
    }
    return cb(null, true);
  },
});

// 校验文件头，防止改后缀伪装
function sniffMedia(buf, isVoice) {
  if (!buf || buf.length < 12) return false;
  if (isVoice) {
    if (buf.subarray(0, 4).toString('hex') === '1a45dfa3') return true; // webm / EBML
    if (buf.subarray(0, 4).toString('ascii') === 'OggS') return true;
    if (buf.subarray(4, 8).toString('ascii') === 'ftyp') return true; // mp4 / m4a
    return false;
  }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  if (buf.subarray(0, 4).toString('ascii') === 'GIF8') return true;
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return true;
  return false;
}

const UPLOAD_URL_RE = /^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp|gif)$/;
const VOICE_URL_RE = /^\/uploads\/[a-f0-9]{32}\.(webm|m4a|ogg)$/;

function parseImages(raw) {
  try {
    const arr = JSON.parse(raw || '[]');
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string' && UPLOAD_URL_RE.test(x)) : [];
  } catch {
    return [];
  }
}

function fileExists(url) {
  if (!url) return false;
  return fs.existsSync(path.join(config.uploadDir, path.basename(url)));
}

function removeUploadFiles(urls) {
  for (const url of urls) {
    if (!url) continue;
    try {
      fs.unlinkSync(path.join(config.uploadDir, path.basename(url)));
    } catch {
      /* 文件可能已经被清理，忽略 */
    }
  }
}

/* ---------------- 工具 ---------------- */

const isUnlocked = () => Date.now() >= config.unlockTime.getTime();

/* ---------- 分页：每页 15 个槽位，前面的页挂满才开下一页 ---------- */
const PER_PAGE = config.limits.slotCount;
const MAX_SLOTS = PER_PAGE * config.limits.maxPages;

function pageInfo(treeCode) {
  const { n, maxSlot } = stmts.countMessages.get(treeCode);
  const openSlots = Math.min(MAX_SLOTS, (Math.floor(n / PER_PAGE) + 1) * PER_PAGE);
  const pageCount = Math.min(
    config.limits.maxPages,
    Math.max(Math.floor(Math.max(maxSlot, 0) / PER_PAGE) + 1, Math.ceil(openSlots / PER_PAGE))
  );
  return { count: n, openSlots, pageCount };
}

function isOwner(tree, req) {
  const token = req.get('x-owner-token');
  return Boolean(token) && safeEqual(token, tree.owner_token);
}

function publicTree(tree) {
  return {
    treeCode: tree.tree_code,
    ownerName: tree.owner_name,
    topperType: tree.topper_type || 'snowman',
    prompt: tree.prompt || '',
    theme: tree.theme || 'aurora',
    createdAt: tree.created_at,
  };
}

// 点歌卡：三项任一有值才算一首歌，标题必填
function parseSong(body) {
  // 注意 typeof null === 'object'：前端未选点歌时传的是 song: null，必须判空
  const raw = body && body.song && typeof body.song === 'object' && !Array.isArray(body.song) ? body.song : {};
  const title = sanitizeName(raw.title, config.limits.songTitleMax);
  if (!title) return null;
  return {
    title,
    artist: sanitizeName(raw.artist, config.limits.songArtistMax),
    lyric: sanitizeText(raw.lyric, config.limits.songLyricMax),
  };
}

function songFromRow(row) {
  if (!row.song_title) return null;
  return { title: row.song_title, artist: row.song_artist, lyric: row.song_lyric };
}

function fail(res, status, error) {
  return res.status(status).json({ ok: false, error });
}

function loadTree(req, res, next) {
  const code = String(req.params.code || '');
  if (!TREE_CODE_RE.test(code)) return fail(res, 400, '树号应为 6 位数字');
  const tree = stmts.findTreeByCode.get(code);
  if (!tree) return fail(res, 404, '没有找到这棵圣诞树，检查一下树号？');
  req.tree = tree;
  return next();
}

/* ---------------- POST /api/trees 创建新树 ---------------- */

treesRouter.post('/trees', createTreeLimiter, (req, res) => {
  const body = req.body || {};
  const ownerName = sanitizeName(body.ownerName, config.limits.ownerNameMax);
  const passcode = String(body.passcode ?? '').trim();
  const topperType = TOPPER_TYPES.includes(body.topperType) ? body.topperType : 'snowman';
  const theme = THEME_TYPES.includes(body.theme) ? body.theme : 'aurora';
  // 树主自定义提问：给访客一个具体的留言方向，留空则用默认标题
  const prompt = sanitizeText(typeof body.prompt === 'string' ? body.prompt : '', config.limits.promptMax);

  if (!ownerName) return fail(res, 400, '先给自己起个昵称吧');
  if (!PASSCODE_RE.test(passcode)) return fail(res, 400, '口令需为 4~6 位数字');

  const treeCode = generateTreeCode();
  const ownerToken = generateOwnerToken();
  const passcodeHash = hashPasscode(passcode);

  try {
    stmts.insertTree.run({ treeCode, ownerName, topperType, passcodeHash, ownerToken, prompt, theme });
  } catch (err) {
    // 极小概率树号撞车，交由全局错误处理并提示重试
    console.error('[trees] insert failed:', err.message);
    return fail(res, 500, '建树失败，请再点一次');
  }

  return res.status(201).json({
    ok: true,
    treeCode,
    ownerToken,
    tree: {
      treeCode,
      ownerName,
      topperType,
      prompt,
      theme,
      createdAt: new Date().toISOString(),
    },
  });
});

/* ---------------- GET /api/trees/:code 查询树 + 已挂挂件 ---------------- */

treesRouter.get('/trees/:code', readTreeLimiter, treeMissLimiter, loadTree, (req, res) => {
  const { tree } = req;
  const owner = isOwner(tree, req);
  const unlocked = isUnlocked();
  const pages = pageInfo(tree.tree_code);

  // 核心时间锁：未到点，一律不下发正文（即便是树主）
  // 到点后也仅树主可见正文，好友侧永远只能看到"挂件 + 署名"
  // 匿名祝福不保存、不下发真实署名，所有人（含树主）统一看到「匿名」
  const canRead = owner && unlocked;

  const messages = stmts.listMessages.all(tree.tree_code).map((m) => {
    const anonymous = Boolean(m.is_anonymous);
    const base = {
      id: m.id,
      slotIndex: m.slot_index,
      senderName: anonymous ? '匿名' : m.sender_name,
      anonymous,
      ornamentType: m.ornament_type,
      // 信纸主题属于"外观"，拆开前就决定好，不下发也不影响；提前下发便于树主预览
      paper: m.paper || 'kraft',
      hasSong: Boolean(m.song_title),
      hasVoice: Boolean(m.voice_url),
      createdAt: m.created_at,
    };
    // 匿名祝福不留串门树号，否则等于变相暴露身份
    if (!anonymous && m.from_tree) base.fromTree = m.from_tree;
    // 正文 / 图片 / 点歌 / 语音都属于祝福内容：只有树主到点后才能看到
    if (!canRead) return base;
    return {
      ...base,
      content: m.content,
      images: parseImages(m.images),
      song: songFromRow(m),
      voiceUrl: m.voice_url || '',
      reaction: m.reaction || '',
      reply: m.reply || '',
      repliedAt: m.replied_at || '',
    };
  });

  return res.json({
    ok: true,
    tree: publicTree(tree),
    messages,
    isOwner: owner,
    unlocked,
    canRead,
    serverTime: new Date().toISOString(),
    unlockTime: config.unlockTime.toISOString(),
    slotCount: config.limits.slotCount,
    slotsPerPage: PER_PAGE,
    maxSlots: MAX_SLOTS,
    openSlots: pages.openSlots,
    pageCount: pages.pageCount,
    maxContentLength: config.limits.contentMax,
    voiceMaxSec: config.limits.voiceMaxSec,
  });
});

/* ---------------- POST /api/trees/:code/verify 用口令找回管理权 ---------------- */

treesRouter.post('/trees/:code/verify', verifyLimiter, loadTree, (req, res) => {
  const passcode = String(req.body?.passcode ?? '').trim();
  if (!PASSCODE_RE.test(passcode)) return fail(res, 400, '请输入 4~6 位数字口令');

  // 按树记录失败次数：即使换 IP 也无法无限枚举
  const now = Date.now();
  if (req.tree.locked_until && new Date(req.tree.locked_until).getTime() > now) {
    return fail(res, 423, '尝试次数过多，请 1 小时后再试');
  }

  if (!verifyPasscode(passcode, req.tree.passcode_hash)) {
    const fails = Number(req.tree.fail_count || 0) + 1;
    if (fails >= 5) {
      stmts.recordVerifyFail.run(0, new Date(now + 60 * 60 * 1000).toISOString(), req.tree.tree_code);
      return fail(res, 423, '尝试次数过多，请 1 小时后再试');
    }
    stmts.recordVerifyFail.run(fails, null, req.tree.tree_code);
    return fail(res, 403, `口令不对，再想想～（还有 ${5 - fails} 次机会）`);
  }

  stmts.resetVerifyFail.run(req.tree.tree_code);
  return res.json({
    ok: true,
    ownerToken: req.tree.owner_token,
    tree: publicTree(req.tree),
  });
});

/* ---------------- POST /api/trees/:code/messages 好友挂祝福 ---------------- */

treesRouter.post('/trees/:code/messages', postMessageLimiter, loadTree, (req, res) => {
  const body = req.body || {};
  const treeCode = req.tree.tree_code;

  const slotIndex = Number(body.slotIndex);
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_SLOTS) {
    return fail(res, 400, '槽位编号不合法');
  }
  if (slotIndex >= pageInfo(treeCode).openSlots) {
    return fail(res, 400, '这一页还没开放，先把前面的位置挂满吧');
  }

  const anonymous = body.anonymous === true;

  // 匿名祝福不要求也不能带署名：直接丢弃昵称，避免真实身份落库或泄露
  let senderName = '';
  if (!anonymous) {
    senderName = sanitizeName(body.senderName, config.limits.senderNameMax);
    if (!senderName) return fail(res, 400, '留个署名吧，或者选择匿名挂上');
  }

  const ornamentType = String(body.ornamentType || '');
  if (!ORNAMENT_TYPES.includes(ornamentType)) return fail(res, 400, '挂件类型不合法');
  const paper = PAPER_TYPES.includes(body.paper) ? body.paper : 'kraft';

  const rawImages = body.images === undefined ? [] : body.images;
  if (!Array.isArray(rawImages)) return fail(res, 400, '图片参数不合法');
  if (rawImages.length > config.limits.maxImages) {
    return fail(res, 400, `最多上传 ${config.limits.maxImages} 张图片`);
  }
  const images = [];
  for (const item of rawImages) {
    if (typeof item !== 'string' || !UPLOAD_URL_RE.test(item)) {
      return fail(res, 400, '图片地址不合法，请重新上传');
    }
    if (!fileExists(item)) return fail(res, 400, '图片已失效，请重新上传');
    images.push(item);
  }

  // 点歌卡（选填）
  const song = parseSong(body);
  // 语音祝福（选填）：必须是本树上传接口产出的地址，且文件真实存在
  let voiceUrl = '';
  if (body.voiceUrl) {
    if (typeof body.voiceUrl !== 'string' || !VOICE_URL_RE.test(body.voiceUrl) || !fileExists(body.voiceUrl)) {
      return fail(res, 400, '语音已失效，请重新录制');
    }
    voiceUrl = body.voiceUrl;
  }

  const rawContent = typeof body.content === 'string' ? body.content : '';
  if ([...rawContent.trim()].length > config.limits.contentMax) {
    return fail(res, 400, `祝福最多 ${config.limits.contentMax} 个字`);
  }
  const content = sanitizeText(rawContent, config.limits.contentMax);
  if (!content && images.length === 0 && !song && !voiceUrl) {
    return fail(res, 400, '写点祝福、传张图片、点首歌或录段语音吧');
  }

  // 串门：访客主动留下自己的树号，邀树主回访。匿名祝福不允许（会暴露身份）
  let fromTree = '';
  if (!anonymous && body.fromTree) {
    const candidate = String(body.fromTree);
    if (TREE_CODE_RE.test(candidate) && candidate !== treeCode && stmts.treeCodeExists.get(candidate)) {
      fromTree = candidate;
    }
  }

  const receiptToken = crypto.randomBytes(16).toString('hex');
  try {
    const info = stmts.insertMessage.run({
      treeCode,
      slotIndex,
      senderName,
      ornamentType,
      content,
      images: JSON.stringify(images),
      isAnonymous: anonymous ? 1 : 0,
      paper,
      songTitle: song?.title || '',
      songArtist: song?.artist || '',
      songLyric: song?.lyric || '',
      voiceUrl,
      fromTree,
      // 回执令牌只下发给发送者：平安夜后凭它查看树主的回应
      receiptToken,
      ipAddress: getClientIp(req),
    });
    const message = {
      id: Number(info.lastInsertRowid),
      slotIndex,
      senderName: anonymous ? '匿名' : senderName,
      anonymous,
      ornamentType,
      paper,
      content,
      images,
      song,
      voiceUrl,
      fromTree,
      createdAt: new Date().toISOString(),
    };
    // receiptToken 只在这一次响应里下发给发送者本人，之后不再返回
    return res
      .status(201)
      .json({ ok: true, message, receiptToken, messageCount: countMessages(treeCode) });
  } catch (err) {
    if (err && err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return fail(res, 409, '这个位置刚被别的朋友挂上啦，换一个位置吧');
    }
    if (err && err.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
      return fail(res, 404, '没有找到这棵圣诞树');
    }
    console.error('[messages] insert failed:', err.message);
    return fail(res, 500, '挂祝福失败，请再试一次');
  }
});

/* ---------------- DELETE /api/trees/:code/messages/:id 树主拆下挂件 ---------------- */

treesRouter.delete('/trees/:code/messages/:id', loadTree, (req, res) => {
  if (!isOwner(req.tree, req)) return fail(res, 403, '只有树主才能拆下挂件');

  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 400, '挂件编号不合法');

  const existing = stmts.findMessageById.get(id, req.tree.tree_code);
  if (!existing) return fail(res, 404, '这个挂件已经不在树上啦');

  db.transaction(() => stmts.deleteMessage.run(id, req.tree.tree_code))();
  removeUploadFiles([...parseImages(existing.images), existing.voice_url]);
  return res.json({ ok: true, deletedId: id });
});

/* ---------------- DELETE /api/trees/:code/messages/:id/mine 访客解锁前撤回 ---------------- */

treesRouter.delete('/trees/:code/messages/:id/mine', receiptLimiter, loadTree, (req, res) => {
  // 服务端强校验时间锁：平安夜到点后禁止访客撤回，防止拆信后篡改历史
  if (isUnlocked()) return fail(res, 423, '平安夜已到，祝福已拆封，不能再撤回啦');

  const token = String(req.get('x-receipt-token') || '').trim();
  if (!RECEIPT_RE.test(token)) return fail(res, 403, '缺少有效的回执凭证');

  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 400, '挂件编号不合法');

  const existing = stmts.findMessageById.get(id, req.tree.tree_code);
  if (!existing) return fail(res, 404, '这条祝福已经不在树上啦');
  if (!existing.receipt_token || !safeEqual(token, existing.receipt_token)) {
    return fail(res, 403, '只能撤回你自己挂上的祝福');
  }

  db.transaction(() => stmts.deleteMessage.run(id, req.tree.tree_code))();
  removeUploadFiles([...parseImages(existing.images), existing.voice_url]);
  return res.json({ ok: true, deletedId: id });
});

/* ---------------- POST /api/trees/:code/messages/:id/reply 树主回信 ---------------- */

treesRouter.post('/trees/:code/messages/:id/reply', loadTree, (req, res) => {
  if (!isOwner(req.tree, req)) return fail(res, 403, '只有树主才能回信');
  if (!isUnlocked()) return fail(res, 423, '祝福还锁着，平安夜 20:00 拆开后再回');

  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 400, '挂件编号不合法');
  const existing = stmts.findMessageById.get(id, req.tree.tree_code);
  if (!existing) return fail(res, 404, '这个挂件已经不在树上啦');

  const body = req.body || {};
  const reaction = body.reaction ? String(body.reaction) : '';
  if (reaction && !REACTION_TYPES.includes(reaction)) return fail(res, 400, '贴纸不合法');
  const reply = sanitizeText(typeof body.reply === 'string' ? body.reply : '', config.limits.replyMax);
  if (!reaction && !reply) return fail(res, 400, '贴个表情或写句回信吧');

  const repliedAt = new Date().toISOString();
  stmts.replyMessage.run(reaction, reply, repliedAt, id, req.tree.tree_code);
  return res.json({ ok: true, id, reaction, reply, repliedAt });
});

/* ---------------- POST /api/trees/:code/receipts 发送者查看回执 ---------------- */

treesRouter.post('/trees/:code/receipts', receiptLimiter, loadTree, (req, res) => {
  const tokens = Array.isArray(req.body?.tokens) ? req.body.tokens : [];
  const clean = [...new Set(tokens.map((t) => String(t)))].filter((t) => RECEIPT_RE.test(t)).slice(0, 30);
  if (!clean.length) return res.json({ ok: true, receipts: [] });

  const unlocked = isUnlocked();
  const rows = stmts.findMessagesByReceipt.all(req.tree.tree_code, JSON.stringify(clean));
  // 未到点：只告知"还没回复"，不泄露任何内容
  const receipts = rows.map((m) => ({
    id: m.id,
    slotIndex: m.slot_index,
    ornamentType: m.ornament_type,
    paper: m.paper || 'kraft',
    // 自己写的祝福本人可见
    content: m.content,
    images: parseImages(m.images),
    song: songFromRow(m),
    voiceUrl: m.voice_url || '',
    replied: Boolean(unlocked && m.replied_at),
    ...(unlocked && m.replied_at
      ? { reaction: m.reaction || '', reply: m.reply || '', repliedAt: m.replied_at }
      : {}),
  }));
  return res.json({ ok: true, receipts, unlocked });
});

/* ---------------- POST /api/trees/:code/uploads 上传图片 / 语音 ---------------- */

treesRouter.post('/trees/:code/uploads', uploadLimiter, loadTree, (req, res, next) => {
  const isVoice = req.query.kind === 'voice';
  const maxBytes = isVoice ? config.limits.voiceMaxBytes : config.limits.imageMaxBytes;
  const label = isVoice ? '语音' : '图片';
  upload.single('file')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return fail(res, 413, `${label}不能超过 ${Math.round(maxBytes / 1024 / 1024)}MB`);
      }
      return fail(res, 400, err.message || '上传失败');
    }
    const file = req.file;
    if (!file) return fail(res, 400, `没有收到${label}`);
    if (file.size > maxBytes) return fail(res, 413, `${label}不能超过 ${Math.round(maxBytes / 1024 / 1024)}MB`);
    if (!sniffMedia(file.buffer, isVoice)) return fail(res, 400, `${label}格式不对，换一个试试`);

    const table = isVoice ? AUDIO_MIME_EXT : IMAGE_MIME_EXT;
    const ext = table[file.mimetype];
    const filename = `${crypto.randomBytes(16).toString('hex')}${ext}`;
    try {
      fs.writeFileSync(path.join(config.uploadDir, filename), file.buffer);
    } catch {
      return fail(res, 500, `保存${label}失败，请再试一次`);
    }
    return res.status(201).json({ ok: true, url: `/uploads/${filename}`, size: file.size });
  });
});

/* ---------------- PATCH /api/trees/:code 树主修改外观 / 口令 ---------------- */

treesRouter.patch('/trees/:code', loadTree, (req, res) => {
  if (!isOwner(req.tree, req)) return fail(res, 403, '只有树主才能修改这棵树');
  const body = req.body || {};
  const code = req.tree.tree_code;
  let changed = false;
  let newOwnerToken = null;

  // 外观与昵称四项可以任意组合修改，未传的沿用原值
  if (
    body.ownerName !== undefined ||
    body.topperType !== undefined ||
    body.prompt !== undefined ||
    body.theme !== undefined
  ) {
    const ownerName =
      body.ownerName !== undefined
        ? sanitizeName(body.ownerName, config.limits.ownerNameMax)
        : req.tree.owner_name;
    if (!ownerName) return fail(res, 400, '树主昵称不能为空');
    const topperType = body.topperType !== undefined ? body.topperType : req.tree.topper_type;
    const theme = body.theme !== undefined ? body.theme : req.tree.theme;
    if (!TOPPER_TYPES.includes(topperType)) return fail(res, 400, '树顶挂件不合法');
    if (!THEME_TYPES.includes(theme)) return fail(res, 400, '冬夜皮肤不合法');
    const prompt = sanitizeText(typeof body.prompt === 'string' ? body.prompt : req.tree.prompt || '', config.limits.promptMax);
    stmts.updateTreeLook.run(ownerName, topperType, prompt, theme, code);
    changed = true;
  }

  if (body.passcode !== undefined) {
    const now = Date.now();
    if (req.tree.locked_until && new Date(req.tree.locked_until).getTime() > now) {
      return fail(res, 423, '尝试次数过多，请 1 小时后再试');
    }
    const oldPasscode = String(body.oldPasscode ?? '').trim();
    const passcode = String(body.passcode ?? '').trim();
    if (!PASSCODE_RE.test(oldPasscode)) return fail(res, 400, '请输入当前正在使用的原口令');
    if (!PASSCODE_RE.test(passcode)) return fail(res, 400, '新口令需为 4~6 位数字');
    if (!verifyPasscode(oldPasscode, req.tree.passcode_hash)) {
      const fails = Number(req.tree.fail_count || 0) + 1;
      if (fails >= 5) {
        stmts.recordVerifyFail.run(0, new Date(now + 60 * 60 * 1000).toISOString(), code);
        return fail(res, 423, '原口令连续错误过多，请 1 小时后再试');
      }
      stmts.recordVerifyFail.run(fails, null, code);
      return fail(res, 403, `原口令不对，再想想～（还有 ${5 - fails} 次机会）`);
    }
    if (oldPasscode === passcode) return fail(res, 400, '新口令不能与原口令相同');
    // 轮换 token：旧 token 立即失效，防止 token 泄露后仍能长期控制树
    newOwnerToken = generateOwnerToken();
    stmts.rotatePasscode.run(hashPasscode(passcode), newOwnerToken, code);
    changed = true;
  }

  if (!changed) return fail(res, 400, '没有需要修改的内容');
  const fresh = stmts.findTreeByCode.get(code);
  return res.json({ ok: true, tree: publicTree(fresh), ...(newOwnerToken ? { ownerToken: newOwnerToken } : {}) });
});

function countMessages(treeCode) {
  return stmts.countMessages.get(treeCode).n;
}
