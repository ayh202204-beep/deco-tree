import express from 'express';
import compression from 'compression';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { db, stmts } from './db.js';
import { treesRouter } from './routes/trees.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildOrigin(req) {
  const proto = req.protocol === 'https' ? 'https' : 'http';
  const host = String(req.get('host') || '').replace(/[^\w.:-]/g, '');
  return host ? `${proto}://${host}` : '';
}

const CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'self'",
  "form-action 'self'",
].join('; ');

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy !== false) app.set('trust proxy', config.trustProxy);

  // gzip 压缩 JS/CSS/HTML/JSON，弱网与隧道下首屏明显更快（图片本身已压缩，自动跳过）
  app.use(compression({ threshold: 512 }));

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Content-Security-Policy', CSP_HEADER);
    next();
  });

  // 微信内置浏览器对 JS/CSS 缓存很激进，HTML 一律不缓存
  app.use(express.json({ limit: '32kb' }));

  // ---------- API ----------
  app.get('/api/health', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    let dbOk = true;
    try {
      db.prepare('SELECT 1').get();
    } catch {
      dbOk = false;
    }

    let disk = null;
    try {
      const s = fs.statfsSync(config.uploadDir);
      disk = { freeBytes: s.bavail * s.bsize };
    } catch {
      /* 某些文件系统不支持 statfs，忽略 */
    }

    const diskOk = !disk || disk.freeBytes > 100 * 1024 * 1024;
    const healthy = dbOk && diskOk;
    return res.status(healthy ? 200 : 503).json({
      ok: healthy,
      env: config.nodeEnv,
      db: dbOk,
      disk,
      unlockTime: config.unlockTime.toISOString(),
      unlocked: Date.now() >= config.unlockTime.getTime(),
      serverTime: new Date().toISOString(),
    });
  });

  // 接口统一禁用缓存，防止代理缓存到带正文的响应
  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use('/api', treesRouter);

  app.use('/api', (req, res) => {
    res.status(404).json({ ok: false, error: '接口不存在' });
  });

  // ---------- 用户上传的祝福图片（随机文件名，可长缓存） ----------
  app.use(
    '/uploads',
    express.static(config.uploadDir, {
      fallthrough: false,
      immutable: true,
      maxAge: '30d',
    })
  );

  // ---------- 前端静态资源（Express 直接托管 dist/） ----------
  const distDir = config.clientDist;
  const indexHtml = path.join(distDir, 'index.html');
  const hasDist = fs.existsSync(indexHtml);

  if (hasDist) {
    // 带 hash 的构建产物：长缓存
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        immutable: true,
        maxAge: '30d',
        fallthrough: false,
      })
    );

    app.use(
      express.static(distDir, {
        index: false,
        setHeaders(res, filePath) {
          if (/\.(html)$/.test(filePath)) res.setHeader('Cache-Control', 'no-cache');
          if (/\.(png|jpe?g|svg|webp|ico|woff2?)$/.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=86400');
          }
        },
      })
    );

    // Vue Router History 模式回退：所有非 /api 的 GET 都返回 index.html
    // 对 /t/:code 动态注入树主专属 <title> 与 OpenGraph 卡片（严格 HTML 转义防 XSS）
    let cachedIndexHtml = null;
    let cachedIndexMtime = 0;
    const readIndexHtml = () => {
      try {
        const mtime = fs.statSync(indexHtml).mtimeMs;
        if (!cachedIndexHtml || mtime !== cachedIndexMtime) {
          cachedIndexHtml = fs.readFileSync(indexHtml, 'utf8');
          cachedIndexMtime = mtime;
        }
        return cachedIndexHtml;
      } catch {
        return null;
      }
    };

    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      if (req.path.startsWith('/api')) return next();
      if (path.extname(req.path)) return next(); // 缺失的静态文件走 404，不返回 HTML
      res.setHeader('Cache-Control', 'no-cache');

      const match = /^\/t\/(\d{6})\/?$/.exec(req.path);
      const html = readIndexHtml();
      if (match && html) {
        const tree = stmts.findTreeByCode.get(match[1]);
        if (tree) {
          const count = stmts.countMessages.get(tree.tree_code)?.n || 0;
          const title = escapeHtml(`${tree.owner_name} 的圣诞树 · 树号 ${tree.tree_code}`);
          const descRaw = tree.prompt
            ? `「${tree.prompt}」已挂 ${count} 份祝福，平安夜 20:00 一起拆开。`
            : `已挂 ${count} 份冬夜祝福，留言先保密，平安夜 20:00 一起拆开。`;
          const desc = escapeHtml(descRaw);
          const origin = buildOrigin(req);
          const ogImg = escapeHtml(origin ? `${origin}/og-cover.png` : '/og-cover.png');
          const injected = html
            .replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`)
            .replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, (_, a, b) => `${a}${desc}${b}`)
            .replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/, (_, a, b) => `${a}${title}${b}`)
            .replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/, (_, a, b) => `${a}${desc}${b}`)
            .replace(/(<meta\s+property="og:image"\s+content=")[^"]*(")/, (_, a, b) => `${a}${ogImg}${b}`);
          return res.type('html').send(injected);
        }
      }
      res.sendFile(indexHtml);
    });
  } else {
    app.get('/', (req, res) => {
      res.status(200).type('text/plain; charset=utf-8').send('前端尚未构建：请在 client/ 下执行 npm run build');
    });
  }

  // 404
  app.use((req, res) => {
    res.status(404).json({ ok: false, error: '资源不存在' });
  });

  // 全局错误处理（JSON 解析错误等）
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ ok: false, error: '请求体不是合法 JSON' });
    }
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({ ok: false, error: '请求体过大' });
    }
    if (err?.status === 404) {
      return res.status(404).json({ ok: false, error: '资源不存在' });
    }
    if (err?.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ ok: false, error: '图片不能超过 5MB' });
    }
    console.error('[server] unhandled:', err);
    return res.status(500).json({ ok: false, error: '服务器开小差了，稍后再试' });
  });

  return app;
}
