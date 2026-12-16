import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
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

export const TOPPER_TYPES = ['snowman', 'star', 'angel', 'reindeer', 'hat'];
export const ORNAMENT_TYPES = [
  'ball',
  'snowflake',
  'gift',
  'gingerbread',
  'glove',
  'mistletoe',
  'ribbon',
  'cupcake',
  'crystalball',
  'pig',
  'secret',
];

const TREE_CODE_RE = /^\d{6}$/;
const PASSCODE_RE = /^\d{4,6}$/;

export const treesRouter = Router();

/* ---------------- 限流器 ---------------- */

const json429 = (message) => (req, res) => {
  res.status(429).json({ ok: false, error: message });
};

// 挂祝福：单 IP 每分钟最多 5 次（题目核心防刷）
const postMessageLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: config.limits.postPerMinute,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: json429('挂得太快啦，歇一会儿再试～'),
});

// 建树：单 IP 每小时最多 20 棵，避免刷库
const createTreeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: config.limits.createPerHour,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: json429('创建的树太多啦，稍后再来试试'),
});

// 口令校验：防暴力枚举 4 位口令
const verifyLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: json429('尝试次数过多，请 10 分钟后再试'),
});

// 图片上传：单 IP 每 10 分钟最多 20 张
const uploadLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: json429('传图太快啦，歇一会儿再试～'),
});

fs.mkdirSync(config.uploadDir, { recursive: true });

const IMAGE_MIME_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.limits.imageMaxBytes, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!IMAGE_MIME_EXT[file.mimetype]) {
      return cb(Object.assign(new Error('只支持 jpg / png / webp / gif 图片'), { statusCode: 400 }));
    }
    return cb(null, true);
  },
});

// 校验文件头，防止改后缀伪装成图片
function sniffImage(buf) {
  if (!buf || buf.length < 12) return false;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  if (buf.subarray(0, 4).toString('ascii') === 'GIF8') return true;
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return true;
  return false;
}

const UPLOAD_URL_RE = /^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp|gif)$/;

function parseImages(raw) {
  try {
    const arr = JSON.parse(raw || '[]');
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string' && UPLOAD_URL_RE.test(x)) : [];
  } catch {
    return [];
  }
}

function removeUploadFiles(images) {
  for (const url of images) {
    try {
      fs.unlinkSync(path.join(config.uploadDir, path.basename(url)));
    } catch {
      /* 文件可能已经被清理，忽略 */
    }
  }
}

/* ---------------- 工具 ---------------- */

const isUnlocked = () => Date.now() >= config.unlockTime.getTime();

const getClientIp = (req) => req.ip || req.socket?.remoteAddress || null;

function isOwner(tree, req) {
  const token = req.get('x-owner-token');
  return Boolean(token) && safeEqual(token, tree.owner_token);
}

function publicTree(tree) {
  return {
    treeCode: tree.tree_code,
    ownerName: tree.owner_name,
    topperType: tree.topper_type || 'snowman',
    createdAt: tree.created_at,
  };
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

  if (!ownerName) return fail(res, 400, '先给自己起个昵称吧');
  if (!PASSCODE_RE.test(passcode)) return fail(res, 400, '口令需为 4~6 位数字');

  const treeCode = generateTreeCode();
  const ownerToken = generateOwnerToken();
  const passcodeHash = hashPasscode(passcode);

  try {
    stmts.insertTree.run({
      treeCode,
      ownerName,
      topperType,
      passcodeHash,
      ownerToken,
    });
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
      createdAt: new Date().toISOString(),
    },
  });
});

/* ---------------- GET /api/trees/:code 查询树 + 已挂挂件 ---------------- */

treesRouter.get('/trees/:code', loadTree, (req, res) => {
  const { tree } = req;
  const owner = isOwner(tree, req);
  const unlocked = isUnlocked();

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
      createdAt: m.created_at,
    };
    // 图片属于祝福内容的一部分：同样只有树主到点后才能看到
    return canRead ? { ...base, content: m.content, images: parseImages(m.images) } : base;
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
    maxContentLength: config.limits.contentMax,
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
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= config.limits.slotCount) {
    return fail(res, 400, '槽位编号不合法');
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
    const filePath = path.join(config.uploadDir, path.basename(item));
    if (!fs.existsSync(filePath)) {
      return fail(res, 400, '图片已失效，请重新上传');
    }
    images.push(item);
  }

  const rawContent = typeof body.content === 'string' ? body.content : '';
  if ([...rawContent.trim()].length > config.limits.contentMax) {
    return fail(res, 400, `祝福最多 ${config.limits.contentMax} 个字`);
  }
  const content = sanitizeText(rawContent, config.limits.contentMax);
  if (!content && images.length === 0) return fail(res, 400, '写点祝福或者传张图片吧');

  try {
    const info = stmts.insertMessage.run({
      treeCode,
      slotIndex,
      senderName,
      ornamentType,
      content,
      images: JSON.stringify(images),
      isAnonymous: anonymous ? 1 : 0,
      ipAddress: getClientIp(req),
    });
    const message = {
      id: Number(info.lastInsertRowid),
      slotIndex,
      senderName: anonymous ? '匿名' : senderName,
      anonymous,
      ornamentType,
      content,
      images,
      createdAt: new Date().toISOString(),
    };
    return res.status(201).json({ ok: true, message, messageCount: countMessages(treeCode) });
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

/* ---------------- DELETE /api/trees/:code/messages/:id 树主拆信前删挂件 ---------------- */

treesRouter.delete('/trees/:code/messages/:id', loadTree, (req, res) => {
  if (!isOwner(req.tree, req)) return fail(res, 403, '只有树主才能拆下挂件');

  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 400, '挂件编号不合法');

  const existing = stmts.findMessageById.get(id, req.tree.tree_code);
  if (!existing) return fail(res, 404, '这个挂件已经不在树上啦');

  db.transaction(() => stmts.deleteMessage.run(id, req.tree.tree_code))();
  removeUploadFiles(parseImages(existing.images));
  return res.json({ ok: true, deletedId: id });
});

/* ---------------- POST /api/trees/:code/uploads 上传祝福图片（单张 ≤5MB） ---------------- */

treesRouter.post('/trees/:code/uploads', uploadLimiter, loadTree, (req, res, next) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return fail(res, 413, `图片不能超过 ${Math.round(config.limits.imageMaxBytes / 1024 / 1024)}MB`);
      }
      return fail(res, 400, err.message || '上传失败');
    }
    const file = req.file;
    if (!file) return fail(res, 400, '没有收到图片');
    if (!sniffImage(file.buffer)) return fail(res, 400, '图片格式不对，换一张试试');

    const ext = IMAGE_MIME_EXT[file.mimetype];
    const filename = `${crypto.randomBytes(16).toString('hex')}${ext}`;
    try {
      fs.writeFileSync(path.join(config.uploadDir, filename), file.buffer);
    } catch {
      return fail(res, 500, '保存图片失败，请再试一次');
    }
    return res.status(201).json({ ok: true, url: `/uploads/${filename}`, size: file.size });
  });
});

/* ---------------- PATCH /api/trees/:code 树主修改树顶/口令 ---------------- */

treesRouter.patch('/trees/:code', loadTree, (req, res) => {
  if (!isOwner(req.tree, req)) return fail(res, 403, '只有树主才能修改这棵树');
  const body = req.body || {};
  const code = req.tree.tree_code;
  let changed = false;
  let newOwnerToken = null;

  if (body.topperType !== undefined) {
    if (!TOPPER_TYPES.includes(body.topperType)) return fail(res, 400, '树顶挂件不合法');
    stmts.updateTreeTopper.run(body.topperType, code);
    changed = true;
  }

  if (body.passcode !== undefined) {
    const passcode = String(body.passcode ?? '').trim();
    if (!PASSCODE_RE.test(passcode)) return fail(res, 400, '口令需为 4~6 位数字');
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
  return stmts.listMessages.all(treeCode).length;
}
