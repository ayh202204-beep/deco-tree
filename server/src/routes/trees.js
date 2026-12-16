import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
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
  const canRead = owner && unlocked;

  const messages = stmts.listMessages.all(tree.tree_code).map((m) => {
    const base = {
      id: m.id,
      slotIndex: m.slot_index,
      senderName: m.sender_name,
      ornamentType: m.ornament_type,
      createdAt: m.created_at,
    };
    return canRead ? { ...base, content: m.content } : base;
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

  if (!verifyPasscode(passcode, req.tree.passcode_hash)) {
    return fail(res, 403, '口令不对，再想想～');
  }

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

  const senderName = sanitizeName(body.senderName, config.limits.senderNameMax);
  if (!senderName) return fail(res, 400, '留个署名吧，让 TA 知道是谁挂的');

  const ornamentType = String(body.ornamentType || '');
  if (!ORNAMENT_TYPES.includes(ornamentType)) return fail(res, 400, '挂件类型不合法');

  const rawContent = body.content;
  if (typeof rawContent !== 'string') return fail(res, 400, '祝福内容不能为空');
  if ([...rawContent.trim()].length > config.limits.contentMax) {
    return fail(res, 400, `祝福最多 ${config.limits.contentMax} 个字`);
  }
  const content = sanitizeText(rawContent, config.limits.contentMax);
  if (!content) return fail(res, 400, '祝福内容不能为空');

  try {
    const info = stmts.insertMessage.run({
      treeCode,
      slotIndex,
      senderName,
      ornamentType,
      content,
      ipAddress: getClientIp(req),
    });
    const message = {
      id: Number(info.lastInsertRowid),
      slotIndex,
      senderName,
      ornamentType,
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
  return res.json({ ok: true, deletedId: id });
});

function countMessages(treeCode) {
  return stmts.listMessages.all(treeCode).length;
}
