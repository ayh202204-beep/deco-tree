# 🎄 圣诞树留言箱 · deco-tree

> 基于原仓库 [shmilyty/deco](https://github.com/shmilyty/deco)（Vue 3 + Express 5 + SQLite）改造的「多棵圣诞树 + 6 位树号 + 服务端时间锁」版本。
> 前端和后端由 Express 在**同一个端口**托管（同源、零跨域），面向微信内置浏览器优化，部署在 Ubuntu VPS + Cloudflare Tunnel 上。

## 相对原仓库的改动

| 模块 | 原仓库 | 现在 |
|---|---|---|
| 数据模型 | Prisma + 单张 `Decoration` 表，全局共享一棵树（每页 10 个礼物翻页） | better-sqlite3 + `trees` / `messages` 两张表，每棵树有 6 位树号，每页 15 个槽位、挂满自动翻页扩容（最多 20 页 300 个） |
| 留言存储 | AES 加密存库，`GET` 时按时间判断是否解密，未解锁返回 `"🔒 封印中..."` | 明文存库，**未到解锁时间时响应里根本不带 `content` 字段**，到点且仅树主可见正文 |
| 身份 | 无（任何人可以看所有礼物、删不了） | 建树下发 `owner_token`；树主 4~6 位口令可通过 `/verify` 找回；树主可拆信后删除挂件 |
| 接口 | `POST /api/decorations`（multer 传图）、`GET /api/decorations` | 9 个 JSON API（建树、查树、口令校验、挂祝福、删祝福、回信、回执、上传图片/语音、改树），单 IP 限流 |
| 前端路由 | `/tree/` 前缀，Home / About 两页 | `/` 建树引导页、`/t/:code` 圣诞树主页（History 模式） |
| 素材 | `tree.png`、`hat.png`、`icons/*.png` | **全部复用**，树身挂件扩充为 **52 个**（原仓库 11 个贴纸 + Microsoft Fluent Emoji 3D 素材），树顶挂件 10 个，回应贴纸 9 个 |
| 新增能力 | — | 每页 15 个金字塔槽位（挂满自动开下一页，树身左右 `‹ 1 / 2 ›` 与滑动切换）、树主自定义提问、三套冬夜皮肤、实时秒级倒计时、彩灯随挂件数点亮 + 满树流星、轻交互彩蛋（点树摇晃加速飘雪 + 左下角小木屋窗户开关灯）、写祝福抽屉（推荐语 + 2000 字 + 最多 3 张 5MB 配图 + 信纸皮肤 + 点歌卡 + 30 秒语音 + 留树号串门）、送完祝福裂变确认卡、拆信翻卡（区分未拆暖金光晕与已拆、支持导出单张贺卡图与隐藏署名开关）、树主贴纸回信、访客回执「TA 回复了你」、到点 Canvas 烟花、年度拆信报告长图、iOS WebKit 兼容的 750×1334 分享海报、Canvas 飘雪、iOS 手势解锁 WebAudio 八音盒 BGM |

## 目录结构

```text
deco-tree/
├── index.html                  # Vite 入口（无外链字体，微信里不卡）
├── package.json / vite.config.js   # 前端依赖与构建（base '/'，产物 dist/）
├── public/
│   ├── tree.webp / og-cover.png # 真实树图（WebP 113KB）/ 动态分享封面图 / hat.png 圣诞帽
│   ├── icons/*.png             # 原仓库 11 个挂件贴纸
│   ├── emoji/                  # Fluent Emoji 3D 素材（MIT）：41 个挂件 + 5 个树顶 + 9 个贴纸 + 界面图标
│   ├── art/                    # bg.svg × 3 套冬夜皮肤（极光 / 暖橙 / 粉紫）+ 4 个 SVG 树顶挂件
│   └── health-check.html       # 上线前微信防红自检页
├── src/
│   ├── views/HomeView.vue      # / 建树引导 + 输入树号直达
│   ├── views/TreeView.vue      # /t/:code 主页面（背景 / 飘雪 / 彩灯 / 树身 / 槽位 + 全部弹层）
│   ├── components/             # SnowCanvas / Fireworks / WriteSheet / SentModal / LettersSheet / CardExportModal / PosterModal / ReportModal / KeepsakeModal / ReceiptModal / ImageLightbox / ToastHost
│   ├── lib/                    # api / store / slots / ornaments / themes / papers / time / toast / music / capture / image
│   ├── router/index.js         # / 与 /t/:code(\d{6})
│   └── styles/base.css
├── server/
│   ├── index.js                # 兼容旧入口：node index.js
│   ├── src/
│   │   ├── index.js            # ★ 后端入口：监听 127.0.0.1:3000、优雅退出、WAL checkpoint
│   │   ├── app.js              # API 路由 + 托管 ../dist + SPA 回退 + 安全响应头
│   │   ├── config.js           # 环境变量（PORT/DB_PATH/UNLOCK_TIME/CLIENT_DIST）
│   │   ├── db.js               # better-sqlite3：WAL、建表、索引、旧库自动补列
│   │   ├── cleanup.js          # 定时清理未被留言引用的孤儿图片 / 语音
│   │   ├── security.js         # scrypt 口令、token 常量时间比对、XSS 清洗
│   │   └── routes/trees.js     # 9 个 API + 限流 + 服务端时间锁
│   ├── scripts/                # smoke-test.mjs（62 项）、backup.mjs、backup.sh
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
| `/api/trees` | POST | 建树：`{ ownerName, passcode, topperType, theme?, prompt? }` → 返回 `treeCode` 与 `ownerToken`；`prompt` 为树主自定义提问（≤60 字），`theme` 为冬夜皮肤 `aurora/hearth/dusk` |
| `/api/trees/:code` | GET | 查树与装饰；带 `x-owner-token` 且已到 `UNLOCK_TIME` 才返回留言的 `content/images/song/voiceUrl/reaction/reply`；`anonymous: true` 的祝福一律只显示「匿名」，匿名祝福不下发串门树号 |
| `/api/trees/:code/verify` | POST | `{ passcode }` 校验树主口令，通过后重新下发 `ownerToken` |
| `/api/trees/:code/messages` | POST | 挂祝福：`{ slotIndex, senderName, anonymous, ornamentType, paper, content(≤2000), images, song: {title, artist, lyric}, voiceUrl, fromTree }`；每页 15 个槽位，当前页挂满自动开放下一页（上限 `MAX_PAGES × 15`）；正文/配图/点歌/语音至少有一样；响应里的 `receiptToken` 只下发一次，访客凭它查看树主回应 |
| `/api/trees/:code/messages/:id` | DELETE | 树主删除挂件（同时清理配图与语音文件），需 `x-owner-token` |
| `/api/trees/:code/messages/:id/reply` | POST | 树主到点后贴贴纸（`reaction`: `tears/laugh/hug/heart/warm/wow/cry/thanks/party`）或写回信（`reply` ≤200 字），需 `x-owner-token` |
| `/api/trees/:code/receipts` | POST | `{ tokens: ['..'] }` 访客用本地保存的回执令牌查询：自己的祝福 + 树主是否已回应（未到点不返回回应内容） |
| `/api/trees/:code/uploads` | POST | 上传配图（multipart 字段 `file`），jpg/png/webp/gif，单张 ≤5MB；`?kind=voice` 上传语音（webm/m4a/ogg，≤5MB）；服务端校验文件头；返回 `/uploads/xxx` |
| `/api/trees/:code` | PATCH | 树主修改 `topperType` / `theme` / `prompt` 或 `passcode`（改口令会轮换 token），需 `x-owner-token` |

首屏性能：`tree.png` 4.3MB→`tree.webp` 113KB、`emoji/*.png` 全部压至 ≤128×128（单张 <6KB，总体积减少 74%）、路由按页拆包 + `html2canvas` / `qrcode` 空闲预热按需加载、移除重度 `backdrop-filter` 与离屏滤镜动画，服务端开启 gzip，微信弱网与低端机滑动流畅。

安全要点：`UNLOCK_TIME` 只由服务端判定（未到点时留言的 `content`、`images`、`song`、`voiceUrl` 都不下发；匿名祝福不保存真实昵称与串门树号；回执令牌 128 位随机、只在提交时下发一次）；口令 scrypt 加盐哈希，连续 5 次错误按树锁定 1 小时；改口令会轮换 `owner_token`，旧 token 立即失效；token 用 `timingSafeEqual` 比较；所有接口 `Cache-Control: no-store`；限流器优先读取 Cloudflare Tunnel 的 `CF-Connecting-IP`（配合 `net.isIP` 校验与 IPv6 `/56` 归并），防止走隧道后全站被误识别为同一本地 IP；上传做 MIME + 文件头双重校验。

## 环境变量（`server/.env`）

| 变量 | 默认 | 说明 |
|---|---|---|
| `PORT` | `3000` | 监听端口（Tunnel 指向 `http://localhost:3000`） |
| `HOST` | `127.0.0.1` | 仅本机监听，公网走 Tunnel |
| `TRUST_CF_HEADER` | `true` | 优先信任 `CF-Connecting-IP` 作为限流真实 IP；**若不走 Cloudflare 直接暴露公网，务必设为 `false`** |
| `UNLOCK_TIME` | `2026-12-24T20:00:00+08:00` | 拆信时间；改成过去的时间并重启即可本地验证拆信 |
| `DB_PATH` | `./data/data.db` | 相对 `server/` 解析 |
| `CLIENT_DIST` | `../dist` | 相对 `server/` 解析 |
| `RATE_POST_PER_MIN` / `RATE_CREATE_PER_HOUR` | `10` / `8` | 单 IP 挂祝福（每分钟）与建树（每小时）限流阈值；每小时 8 棵兼顾宿舍/家庭共用 Wi-Fi 与防脚本刷库 |
| `RATE_READ_PER_MIN` / `RATE_MISS_PER_10MIN` | `60` / `30` | 单 IP 查树限流与 404 空号探测限流（防批量枚举 6 位树号） |
| `MAX_PAGES` | `20` | 每棵树最多开放页数（每页 15 个槽位，默认最多 300 个） |

## 部署（Ubuntu VPS + Cloudflare Tunnel）

1. **微信防红测试**：先把服务跑起来，把 `https://你的子域名/health-check.html` 发到微信「文件传输助手」点开，确认没有拦截页再做后面的。
2. **systemd**：把仓库放到 `/opt/deco-tree`，`useradd -r deco && chown -R deco:deco /opt/deco-tree`，复制 `deploy/deco-tree.service` 到 `/etc/systemd/system/`，然后 `systemctl daemon-reload && systemctl enable --now deco-tree`。
3. **Cloudflare Tunnel**：Zero Trust 面板新增 Public Hostname 指向 `http://localhost:3000`，或参考 `deploy/cloudflared-config.yml` 自建 config。
4. **备份**：`10 4 * * *` 执行 `server/scripts/backup.sh`（有 `sqlite3` 用 `.backup`，否则回退 `backup.mjs`）；脚本同时打包 `data/uploads/` 配图，自动各保留最近 14 份。

## 验收记录（本地已实测）

- 后端 `node scripts/smoke-test.mjs http://127.0.0.1:3100`：**85 项全部通过**（含查树 404 防批量枚举限流、动态 OG 转义与 CSP 安全头、树主修改昵称、访客解锁前凭回执撤回与解锁后 423 拦截、改口令验原口令、Cloudflare `CF-Connecting-IP` 真实 IP 限流与防误伤、满 15 槽位自动翻页扩容与防跳页、槽位冲突、2000 字上限、越界挂件、图片/语音上传与伪装拦截、越权删除 403、口令找回、连续错误口令按树锁定、改口令轮换 token 且旧 token 失效、时间锁剥离正文/图片/点歌/语音、匿名不落昵称与串门树号、自定义提问与皮肤、回执与回信权限、`song: null` 正常挂祝福等）。
- 解锁实例（`UNLOCK_TIME` 设为过去）：树主拆信默认「翻卡」逐封拆开，信件按写信人选的信纸皮肤渲染，点歌显示黑胶卡；贴贴纸 / 写回信后，访客再次打开该树，挂件亮起「✉ TA 回复了你」，点开可看到自己的祝福与树主回应；「生成拆信报告」输出 750×1334 年度报告长图。
- 前端 390×844 实测：首页可选题提问（预设模板）与三种冬夜皮肤；彩灯随挂件数量 3 / 8 / 15 逐层点亮，满树触发流星；到点瞬间播放 5 秒 Canvas 烟花；访客写祝福可选信纸、点歌、录音（最多 30 秒，不支持的设备自动隐藏）与「留下我的树号」串门。
- 前端端到端（Playwright 390×844 微信尺寸）：首页建树 → 自动跳转 `/t/:code` → 访客主按钮「给 TA 挂个祝福」→ 推荐语/配图上传/挂祝福 → 树主「布置树 / 管理口令 / 拆信」→ 解锁面板展示正文与配图 → 生成海报（750×1334 含二维码与毛玻璃卡片）。
- 截图见 `docs/screenshots/`。
