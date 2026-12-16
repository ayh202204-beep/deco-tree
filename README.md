# 🎄 圣诞树留言箱 · deco-tree

> 基于原仓库 [shmilyty/deco](https://github.com/shmilyty/deco)（Vue 3 + Express 5 + SQLite）改造的「多棵圣诞树 + 6 位树号 + 服务端时间锁」版本。
> 前端和后端由 Express 在**同一个端口**托管（同源、零跨域），面向微信内置浏览器优化，部署在 Ubuntu VPS + Cloudflare Tunnel 上。

## 相对原仓库的改动

| 模块 | 原仓库 | 现在 |
|---|---|---|
| 数据模型 | Prisma + 单张 `Decoration` 表，全局共享一棵树（每页 10 个礼物翻页） | better-sqlite3 + `trees` / `messages` 两张表，每棵树有 6 位树号和 15 个固定槽位 |
| 留言存储 | AES 加密存库，`GET` 时按时间判断是否解密，未解锁返回 `"🔒 封印中..."` | 明文存库，**未到解锁时间时响应里根本不带 `content` 字段**，到点且仅树主可见正文 |
| 身份 | 无（任何人可以看所有礼物、删不了） | 建树下发 `owner_token`；树主 4~6 位口令可通过 `/verify` 找回；树主可拆信后删除挂件 |
| 接口 | `POST /api/decorations`（multer 传图）、`GET /api/decorations` | 7 个 JSON API（建树、查树、口令校验、挂祝福、删祝福、上传配图、改树），单 IP 限流 |
| 前端路由 | `/tree/` 前缀，Home / About 两页 | `/` 建树引导页、`/t/:code` 圣诞树主页（History 模式） |
| 素材 | `tree.png`、`hat.png`、`icons/*.png` | **全部复用**，树身挂件改为 11 个原生 PNG 贴纸，树顶挂件新增「圣诞帽」 |
| 新增能力 | — | 15 个金字塔槽位（1-2-3-4-5，同层间距 18%）、写祝福抽屉（推荐语 + 2000 字 + 最多 3 张 5MB 配图）、树主/访客双套底部入口、换树顶与管理口令、树主拆信面板、口令找回、送祝福输入树号直达、750×1334 海报（二维码 + 毛玻璃卡片）、Canvas 飘雪、WebAudio 八音盒 BGM |

## 目录结构

```text
deco-tree/
├── index.html                  # Vite 入口（无外链字体，微信里不卡）
├── package.json / vite.config.js   # 前端依赖与构建（base '/'，产物 dist/）
├── public/
│   ├── tree.png / hat.png      # 原仓库真实树图与圣诞帽
│   ├── icons/*.png             # 原仓库 11 个挂件贴纸
│   ├── art/                    # bg.svg 冬夜背景 + 4 个 SVG 树顶挂件
│   └── health-check.html       # 上线前微信防红自检页
├── src/
│   ├── views/HomeView.vue      # / 建树引导 + 输入树号直达
│   ├── views/TreeView.vue      # /t/:code 主页面（4 层叠加 + 20 槽位 + 全部弹层）
│   ├── components/             # SnowCanvas / WriteSheet / LettersSheet / PosterModal / ToastHost
│   ├── lib/                    # api / store / slots / ornaments / time / toast / music
│   ├── router/index.js         # / 与 /t/:code(\d{6})
│   └── styles/base.css
├── server/
│   ├── index.js                # 兼容旧入口：node index.js
│   ├── src/
│   │   ├── index.js            # ★ 后端入口：监听 127.0.0.1:3000、优雅退出、WAL checkpoint
│   │   ├── app.js              # API 路由 + 托管 ../dist + SPA 回退 + 安全响应头
│   │   ├── config.js           # 环境变量（PORT/DB_PATH/UNLOCK_TIME/CLIENT_DIST）
│   │   ├── db.js               # better-sqlite3：WAL、建表、索引
│   │   ├── security.js         # scrypt 口令、token 常量时间比对、XSS 清洗
│   │   └── routes/trees.js     # 7 个 API + 限流 + 服务端时间锁
│   ├── scripts/                # smoke-test.mjs（24 项）、backup.mjs、backup.sh
│   ├── .env.example
│   └── data/                   # SQLite 数据（已 gitignore）
├── deploy/
│   ├── deco-tree.service       # systemd 守护
│   ├── cloudflared-config.yml  # Tunnel ingress 示例
│   └── crontab.example         # 每日备份
└── docs/screenshots/           # 实测截图
```

## 本地运行

```bash
# 1) 后端（依赖 better-sqlite3 原生模块，需要 python3 + make + g++）
# npm 11+ 若提示 build scripts 未授权，先执行：npm install-scripts approve better-sqlite3
cd server
cp .env.example .env
npm install
node src/index.js          # http://127.0.0.1:3000

# 2) 前端构建（Express 会直接托管 dist/）
cd ..
npm install
npm run build              # 产出 dist/

# 3) 重新打开 http://127.0.0.1:3000 就是完整应用
```

开发时前端可跑 `npm run dev`（5173），`vite.config.js` 已把 `/api` 代理到 3000。

## API

| 接口 | 方法 | 说明 |
|---|---|---|
| `/api/trees` | POST | 建树：`{ ownerName, passcode, topperType }` → 返回 `treeCode` 与 `ownerToken` |
| `/api/trees/:code` | GET | 查树与装饰；带 `x-owner-token` 且已到 `UNLOCK_TIME` 才返回留言 `content/images`；`anonymous: true` 的祝福一律只显示「匿名」 |
| `/api/trees/:code/verify` | POST | `{ passcode }` 校验树主口令，通过后重新下发 `ownerToken` |
| `/api/trees/:code/messages` | POST | 挂祝福：`{ slotIndex(0~14), senderName, anonymous, ornamentType, content(≤2000), images: ['/uploads/..'] }`；`anonymous: true` 可不填昵称且真实昵称不落库；同槽位 409；单 IP 每分钟 10 次 |
| `/api/trees/:code/messages/:id` | DELETE | 树主删除挂件（同时清理配图文件），需 `x-owner-token` |
| `/api/trees/:code/uploads` | POST | 上传祝福配图（multipart 字段 `image`），jpg/png/webp/gif，单张 ≤5MB，服务端校验文件头；返回 `/uploads/xxx` |
| `/api/trees/:code` | PATCH | 树主修改 `topperType` 或 `passcode`，需 `x-owner-token` |

安全要点：`UNLOCK_TIME` 只由服务端判定（未到点时留言的 `content` 与 `images` 都不下发；匿名祝福不保存真实昵称）；口令 scrypt 加盐哈希，连续 5 次错误按树锁定 1 小时；改口令会轮换 `owner_token`，旧 token 立即失效；token 用 `timingSafeEqual` 比较；所有接口 `Cache-Control: no-store`；`trust proxy = 1` 从 Cloudflare 转发头取真实 IP；上传做 MIME + 文件头双重校验。

## 环境变量（`server/.env`）

| 变量 | 默认 | 说明 |
|---|---|---|
| `PORT` | `3000` | 监听端口（Tunnel 指向 `http://localhost:3000`） |
| `HOST` | `127.0.0.1` | 仅本机监听，公网走 Tunnel |
| `UNLOCK_TIME` | `2026-12-24T20:00:00+08:00` | 拆信时间；改成过去的时间并重启即可本地验证拆信 |
| `DB_PATH` | `./data/data.db` | 相对 `server/` 解析 |
| `CLIENT_DIST` | `../dist` | 相对 `server/` 解析 |
| `RATE_POST_PER_MIN` / `RATE_CREATE_PER_HOUR` | `10` / `20` | 限流阈值 |

## 部署（Ubuntu VPS + Cloudflare Tunnel）

1. **微信防红测试**：先把服务跑起来，把 `https://你的子域名/health-check.html` 发到微信「文件传输助手」点开，确认没有拦截页再做后面的。
2. **systemd**：把仓库放到 `/opt/deco-tree`，`useradd -r deco && chown -R deco:deco /opt/deco-tree`，复制 `deploy/deco-tree.service` 到 `/etc/systemd/system/`，然后 `systemctl daemon-reload && systemctl enable --now deco-tree`。
3. **Cloudflare Tunnel**：Zero Trust 面板新增 Public Hostname 指向 `http://localhost:3000`，或参考 `deploy/cloudflared-config.yml` 自建 config。
4. **备份**：`10 4 * * *` 执行 `server/scripts/backup.sh`（有 `sqlite3` 用 `.backup`，否则回退 `backup.mjs`）；脚本同时打包 `data/uploads/` 配图，自动各保留最近 14 份。

## 验收记录（本地已实测）

- 后端 `node scripts/smoke-test.mjs http://127.0.0.1:3200`：**42 项全部通过**（槽位冲突、2000 字上限、越界挂件、图片上传/伪装拦截/5MB 超限、限流 429、越权删除 403、口令找回、连续错误口令按树锁定、改口令轮换 token 且旧 token 失效、时间锁剥离正文与图片、匿名不落昵称且树主也看不到真实署名等）。
- 解锁实例（`UNLOCK_TIME` 设为过去）：树主进入「拆信」能看到 4 条正文并成功删除 1 条；匿名仍拿不到 `content`。
- 前端 390×844 实测：写祝福可选「署名 / 匿名」；匿名祝福在树上只显示「匿名」，访客点击仅提示挑空位，不会弹出内容；树主拆信面板显示「匿名朋友 / 匿名」标签，未解锁时正文仍打码；改口令后前端自动保存新 token，旧 token 立即失效。
- 前端端到端（Playwright 390×844 微信尺寸）：首页建树 → 自动跳转 `/t/:code` → 访客主按钮「给 TA 挂个祝福」→ 推荐语/配图上传/挂祝福 → 树主「换树顶 / 管理口令 / 拆信」→ 解锁面板展示正文与配图 → 生成海报（750×1334 含二维码与毛玻璃卡片）。
- 截图见 `docs/screenshots/`。
