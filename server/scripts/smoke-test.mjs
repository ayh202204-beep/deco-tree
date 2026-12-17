/**
 * 后端接口冒烟测试：node scripts/smoke-test.mjs [baseUrl]
 * 覆盖：建树 / 查询时间锁 / 挂祝福 / 图片上传 / 限流 / XSS 清洗 / 越权删除 / 口令找回 / 修改树
 */
const BASE = process.argv[2] || 'http://127.0.0.1:3100';

let passed = 0;
let failed = 0;

function check(name, cond, extra = '') {
  if (cond) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failed += 1;
    console.log(`  ✗ ${name} ${extra}`);
  }
}

async function api(method, path, { body, token, headers = {} } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { 'x-owner-token': token } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* 非 JSON */
  }
  return { status: res.status, body: json, headers: res.headers };
}

const uniqueIp = () => `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;

console.log(`\n== smoke test @ ${BASE} ==`);

// 1. 创建树
const ip = uniqueIp();
const created = await api('POST', '/api/trees', {
  body: { ownerName: '小鹿<script>x</script>', passcode: '1234', topperType: 'snowman' },
  headers: { 'x-forwarded-for': ip },
});
check('POST /api/trees 返回 201', created.status === 201, JSON.stringify(created.body));
check('生成 6 位树号', /^\d{6}$/.test(created.body?.treeCode || ''), created.body?.treeCode);
check('返回 ownerToken', typeof created.body?.ownerToken === 'string' && created.body.ownerToken.length > 20);
check('树主昵称已去除标签', created.body?.tree?.ownerName === '小鹿', created.body?.tree?.ownerName);
const { treeCode, ownerToken } = created.body;

// 2. 未到解锁时间：树主也拿不到正文
const ipHeader = { 'x-forwarded-for': uniqueIp() };
const m1 = await api('POST', `/api/trees/${treeCode}/messages`, {
  body: { slotIndex: 3, senderName: '阿橘', ornamentType: 'ball', content: '<b>圣诞快乐</b><script>alert(1)<\/script>天天开心' },
  headers: ipHeader,
});
check('POST message 返回 201', m1.status === 201, JSON.stringify(m1.body));

const gotOwner = await api('GET', `/api/trees/${treeCode}`, { token: ownerToken });
check('GET 树详情 200', gotOwner.status === 200);
check('未解锁时树主也看不到 content', gotOwner.body?.messages?.[0] && !('content' in gotOwner.body.messages[0]), JSON.stringify(gotOwner.body?.messages?.[0]));
check('未解锁时保留槽位/挂件/署名', gotOwner.body?.messages?.[0]?.slotIndex === 3 && gotOwner.body?.messages?.[0]?.ornamentType === 'ball' && gotOwner.body?.messages?.[0]?.senderName === '阿橘');
check('isOwner 正确识别', gotOwner.body?.isOwner === true && gotOwner.body?.unlocked === false && gotOwner.body?.canRead === false);

const gotAnon = await api('GET', `/api/trees/${treeCode}`);
check('匿名访问非树主', gotAnon.body?.isOwner === false && gotAnon.body?.canRead === false);
check('匿名 GET 不含 content', !('content' in (gotAnon.body?.messages?.[0] || {})));

// 2.5 匿名祝福
const mAnon = await api('POST', `/api/trees/${treeCode}/messages`, {
  body: { slotIndex: 12, senderName: '真名不该出现', ornamentType: 'snowflake', content: '匿名的心意', anonymous: true },
  headers: { 'x-forwarded-for': uniqueIp() },
});
check(
  '匿名祝福无需署名且丢弃真实昵称',
  mAnon.status === 201 && mAnon.body?.message?.anonymous === true && mAnon.body?.message?.senderName === '匿名',
  JSON.stringify(mAnon.body)
);
const noName = await api('POST', `/api/trees/${treeCode}/messages`, {
  body: { slotIndex: 14, senderName: '', ornamentType: 'gift', content: '无署名' },
  headers: { 'x-forwarded-for': uniqueIp() },
});
check('非匿名且未填署名返回 400', noName.status === 400, `${noName.status}`);

const guestView = await api('GET', `/api/trees/${treeCode}`);
const guestAnon = guestView.body?.messages?.find((m) => m.slotIndex === 12);
check('匿名祝福对访客隐藏昵称与正文', guestAnon?.senderName === '匿名' && guestAnon?.anonymous === true && !('content' in (guestAnon || {})), JSON.stringify(guestAnon));

const ownerView = await api('GET', `/api/trees/${treeCode}`, { token: ownerToken });
const ownerAnon = ownerView.body?.messages?.find((m) => m.slotIndex === 12);
check(
  '未解锁时树主也看不到匿名祝福昵称与正文',
  ownerAnon?.senderName === '匿名' && !('content' in (ownerAnon || {})),
  JSON.stringify(ownerAnon)
);

// 3. 槽位冲突
const dup = await api('POST', `/api/trees/${treeCode}/messages`, {
  body: { slotIndex: 3, senderName: '路人', ornamentType: 'glove', content: '占坑' },
  headers: { 'x-forwarded-for': uniqueIp() },
});
check('同槽位重复挂返回 409', dup.status === 409, `${dup.status} ${JSON.stringify(dup.body)}`);

// 4. 校验
const tooLong = await api('POST', `/api/trees/${treeCode}/messages`, {
  body: { slotIndex: 4, senderName: '路人', ornamentType: 'glove', content: '字'.repeat(2001) },
  headers: { 'x-forwarded-for': uniqueIp() },
});
check('超过 2000 字返回 400', tooLong.status === 400, `${tooLong.status}`);
const badSlot = await api('POST', `/api/trees/${treeCode}/messages`, {
  body: { slotIndex: 15, senderName: '路人', ornamentType: 'glove', content: 'hi' },
  headers: { 'x-forwarded-for': uniqueIp() },
});
check('槽位越界返回 400', badSlot.status === 400, `${badSlot.status}`);
const badOrn = await api('POST', `/api/trees/${treeCode}/messages`, {
  body: { slotIndex: 4, senderName: '路人', ornamentType: 'bomb', content: 'hi' },
  headers: { 'x-forwarded-for': uniqueIp() },
});
check('非法挂件类型返回 400', badOrn.status === 400, `${badOrn.status}`);

// 5. 限流：同一 IP 每分钟 10 次（用独立树，避免占用上面的槽位）
const rlCreated = await api('POST', '/api/trees', {
  body: { ownerName: '限流测试', passcode: '1234' },
  headers: { 'x-forwarded-for': uniqueIp() },
});
const rlCode = rlCreated.body?.treeCode;
const rlIp = uniqueIp();
let limited = false;
for (let i = 0; i < 11; i += 1) {
  const r = await api('POST', `/api/trees/${rlCode}/messages`, {
    body: { slotIndex: i, senderName: '刷屏机', ornamentType: 'gift', content: `第${i}条` },
    headers: { 'x-forwarded-for': rlIp },
  });
  if (r.status === 429) limited = true;
}
check('单 IP 第 11 次触发 429 限流', limited);

// 6. 越权删除
const msgId = m1.body?.message?.id;
const delNoAuth = await api('DELETE', `/api/trees/${treeCode}/messages/${msgId}`);
check('无 token 删除返回 403', delNoAuth.status === 403, `${delNoAuth.status}`);
const delWrong = await api('DELETE', `/api/trees/${treeCode}/messages/${msgId}`, { token: 'wrong-token' });
check('错误 token 删除返回 403', delWrong.status === 403, `${delWrong.status}`);
const delOk = await api('DELETE', `/api/trees/${treeCode}/messages/${msgId}`, { token: ownerToken });
check('树主删除返回 200', delOk.status === 200, `${delOk.status}`);

// 7. 口令找回
const verifyBad = await api('POST', `/api/trees/${treeCode}/verify`, { body: { passcode: '0000' } });
check('错误口令返回 403', verifyBad.status === 403, `${verifyBad.status}`);
const verifyOk = await api('POST', `/api/trees/${treeCode}/verify`, { body: { passcode: '1234' } });
check('正确口令返回 ownerToken', verifyOk.status === 200 && verifyOk.body?.ownerToken === ownerToken, `${verifyOk.status}`);

// 7.1 连续错误口令按树锁定（换 IP 也不能继续枚举）
const lockCreated = await api('POST', '/api/trees', {
  body: { ownerName: '锁定测试', passcode: '1234' },
  headers: { 'x-forwarded-for': uniqueIp() },
});
const lockCode = lockCreated.body?.treeCode;
let lockStatus = 0;
for (let i = 0; i < 5; i += 1) {
  const r = await api('POST', `/api/trees/${lockCode}/verify`, {
    body: { passcode: '0000' },
    headers: { 'x-forwarded-for': uniqueIp() },
  });
  lockStatus = r.status;
}
check('连续 5 次错误口令后返回 423', lockStatus === 423, `${lockStatus}`);
const stillLocked = await api('POST', `/api/trees/${lockCode}/verify`, {
  body: { passcode: '1234' },
  headers: { 'x-forwarded-for': uniqueIp() },
});
check('锁定期间正确口令也被拒绝', stillLocked.status === 423, `${stillLocked.status}`);

// 7.5 图片上传 + 2000 字正文
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);
async function upload(file, filename, type) {
  const fd = new FormData();
  fd.append('file', new Blob([file], { type }), filename);
  const res = await fetch(`${BASE}/api/trees/${treeCode}/uploads`, {
    method: 'POST',
    body: fd,
    headers: { 'x-forwarded-for': uniqueIp() },
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* 非 JSON */
  }
  return { status: res.status, body: json };
}
const upOk = await upload(png, 'tiny.png', 'image/png');
check('上传图片返回 201', upOk.status === 201 && /^\/uploads\/[a-f0-9]{32}\.png$/.test(upOk.body?.url || ''), JSON.stringify(upOk.body));
const upBad = await upload(Buffer.from('not-an-image'), 'fake.png', 'image/png');
check('伪装图片被文件头校验拦截', upBad.status === 400, `${upBad.status}`);
const bigPng = Buffer.concat([png, Buffer.alloc(1024 * 1024 * 5)]);
const upBig = await upload(bigPng, 'big.png', 'image/png');
check('超过 5MB 返回 413', upBig.status === 413, `${upBig.status}`);

const mImg = await api('POST', `/api/trees/${treeCode}/messages`, {
  body: { slotIndex: 2, senderName: '图图', ornamentType: 'cupcake', content: '字'.repeat(2000), images: [upOk.body.url] },
  headers: { 'x-forwarded-for': uniqueIp() },
});
check('2000 字 + 配图挂祝福返回 201', mImg.status === 201, JSON.stringify(mImg.body));
const badImg = await api('POST', `/api/trees/${treeCode}/messages`, {
  body: { slotIndex: 5, senderName: '图图', ornamentType: 'cupcake', content: 'x', images: ['/etc/passwd'] },
  headers: { 'x-forwarded-for': uniqueIp() },
});
check('非法图片地址返回 400', badImg.status === 400, `${badImg.status}`);
const lockedImg = await api('GET', `/api/trees/${treeCode}`, { token: ownerToken });
check('未解锁时图片同样不下发', lockedImg.body?.messages?.every((m) => !('images' in m)));

// 7.6 树主修改树顶 / 口令
const patchNoAuth = await api('PATCH', `/api/trees/${treeCode}`, { body: { topperType: 'hat' } });
check('未带 token 修改树返回 403', patchNoAuth.status === 403, `${patchNoAuth.status}`);
const patchTopper = await api('PATCH', `/api/trees/${treeCode}`, { token: ownerToken, body: { topperType: 'hat' } });
check('树主更换树顶返回 200', patchTopper.status === 200 && patchTopper.body?.tree?.topperType === 'hat', JSON.stringify(patchTopper.body));
const patchPassNoOld = await api('PATCH', `/api/trees/${treeCode}`, { token: ownerToken, body: { passcode: '8899' } });
check('改口令未传原口令返回 400', patchPassNoOld.status === 400, `${patchPassNoOld.status}`);
const patchPassWrongOld = await api('PATCH', `/api/trees/${treeCode}`, { token: ownerToken, body: { oldPasscode: '0000', passcode: '8899' } });
check('改口令原口令错误返回 403', patchPassWrongOld.status === 403, `${patchPassWrongOld.status}`);
const patchPassSame = await api('PATCH', `/api/trees/${treeCode}`, { token: ownerToken, body: { oldPasscode: '1234', passcode: '1234' } });
check('新旧口令相同返回 400', patchPassSame.status === 400, `${patchPassSame.status}`);
const patchPass = await api('PATCH', `/api/trees/${treeCode}`, { token: ownerToken, body: { oldPasscode: '1234', passcode: '8899' } });
const rotatedToken = patchPass.body?.ownerToken;
check(
  '验证原口令通过后修改口令返回 200 并轮换 token',
  patchPass.status === 200 && typeof rotatedToken === 'string' && rotatedToken !== ownerToken,
  JSON.stringify(patchPass.body)
);
const oldTokenPatch = await api('PATCH', `/api/trees/${treeCode}`, { token: ownerToken, body: { topperType: 'star' } });
check('旧 token 在改口令后立即失效', oldTokenPatch.status === 403, `${oldTokenPatch.status}`);
const newTokenPatch = await api('PATCH', `/api/trees/${treeCode}`, { token: rotatedToken, body: { topperType: 'angel' } });
check('新 token 可继续管理树', newTokenPatch.status === 200, `${newTokenPatch.status}`);
const verifyNew = await api('POST', `/api/trees/${treeCode}/verify`, { body: { passcode: '8899' } });
check('新口令可找回且返回轮换后的 token', verifyNew.status === 200 && verifyNew.body?.ownerToken === rotatedToken, `${verifyNew.status}`);

// 7.7 互动玩法：话题 / 皮肤 / 信纸 / 点歌 / 语音 / 串门 / 回信回执
const featCreated = await api('POST', '/api/trees', {
  body: { ownerName: '玩法测试', passcode: '1234', prompt: '2026 年你对我印象最深的一件事是？', theme: 'hearth' },
  headers: { 'x-forwarded-for': uniqueIp() },
});
check(
  '建树可带自定义提问与冬夜皮肤',
  featCreated.status === 201 && featCreated.body?.tree?.prompt === '2026 年你对我印象最深的一件事是？' && featCreated.body?.tree?.theme === 'hearth',
  JSON.stringify(featCreated.body?.tree)
);
const featCode = featCreated.body?.treeCode;
const featToken = featCreated.body?.ownerToken;
const featTree = await api('GET', `/api/trees/${featCode}`);
check('查树返回 prompt / theme', featTree.body?.tree?.prompt && featTree.body?.tree?.theme === 'hearth', JSON.stringify(featTree.body?.tree));

const patchPrompt = await api('PATCH', `/api/trees/${featCode}`, { token: featToken, body: { prompt: '匿名夸我一句', theme: 'dusk' } });
check('树主可改提问与皮肤', patchPrompt.status === 200 && patchPrompt.body?.tree?.theme === 'dusk' && patchPrompt.body?.tree?.prompt === '匿名夸我一句', JSON.stringify(patchPrompt.body));
const patchBadTheme = await api('PATCH', `/api/trees/${featCode}`, { token: featToken, body: { theme: 'neon' } });
check('非法皮肤返回 400', patchBadTheme.status === 400, `${patchBadTheme.status}`);
const patchTooLong = await api('PATCH', `/api/trees/${featCode}`, { token: featToken, body: { prompt: '问'.repeat(80) } });
check('提问超过 60 字被截断', patchTooLong.status === 200 && [...patchTooLong.body?.tree?.prompt].length === 60, patchTooLong.body?.tree?.prompt?.length);

async function uploadVoice(buf, filename, type) {
  const fd = new FormData();
  fd.append('file', new Blob([buf], { type }), filename);
  const res = await fetch(`${BASE}/api/trees/${featCode}/uploads?kind=voice`, {
    method: 'POST',
    body: fd,
    headers: { 'x-forwarded-for': uniqueIp() },
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* 非 JSON */
  }
  return { status: res.status, body: json };
}
const webm = Buffer.concat([Buffer.from('1a45dfa3', 'hex'), Buffer.alloc(64)]);
const voiceOk = await uploadVoice(webm, 'v.webm', 'audio/webm');
check('上传语音返回 201', voiceOk.status === 201 && /^\/uploads\/[a-f0-9]{32}\.webm$/.test(voiceOk.body?.url || ''), JSON.stringify(voiceOk.body));
const voiceBad = await uploadVoice(Buffer.from('not-audio'), 'v.webm', 'audio/webm');
check('伪装语音被文件头校验拦截', voiceBad.status === 400, `${voiceBad.status}`);
const voiceWrongType = await uploadVoice(webm, 'v.webm', 'image/png');
check('语音接口拒绝非音频 MIME', voiceWrongType.status === 400, `${voiceWrongType.status}`);

const mFull = await api('POST', `/api/trees/${featCode}/messages`, {
  body: {
    slotIndex: 0,
    senderName: '点歌人',
    ornamentType: 'gift',
    paper: 'snow',
    content: '',
    song: { title: '晴天', artist: '周杰伦', lyric: '故事的小黄花' },
    voiceUrl: voiceOk.body.url,
    fromTree: rlCode,
  },
  headers: { 'x-forwarded-for': uniqueIp() },
});
check(
  '点歌 + 语音 + 留树号可不写正文挂祝福',
  mFull.status === 201 && mFull.body?.message?.song?.title === '晴天' && mFull.body?.message?.fromTree === rlCode && mFull.body?.message?.paper === 'snow',
  JSON.stringify(mFull.body)
);
const receipt = mFull.body?.receiptToken;
check('返回 32 位回执令牌', /^[a-f0-9]{32}$/.test(receipt || ''), String(receipt));

const mAnonFrom = await api('POST', `/api/trees/${featCode}/messages`, {
  body: { slotIndex: 1, senderName: 'x', ornamentType: 'ball', content: '匿名的我', anonymous: true, fromTree: rlCode },
  headers: { 'x-forwarded-for': uniqueIp() },
});
check('匿名祝福不保存串门树号', mAnonFrom.status === 201 && !mAnonFrom.body?.message?.fromTree, JSON.stringify(mAnonFrom.body));

// 前端选了挂件/信纸但没选点歌时，payload 里 song 是 null —— 必须正常挂上（曾因 typeof null === 'object' 导致 500）
const mNullSong = await api('POST', `/api/trees/${featCode}/messages`, {
  body: { slotIndex: 4, senderName: '路人', ornamentType: 'ball', content: '没点歌', paper: 'kraft', song: null, images: [], voiceUrl: '' },
  headers: { 'x-forwarded-for': uniqueIp() },
});
check('song 为 null 时正常挂祝福', mNullSong.status === 201 && !mNullSong.body?.message?.song, `${mNullSong.status} ${JSON.stringify(mNullSong.body)}`);

const mBadPaper = await api('POST', `/api/trees/${featCode}/messages`, {
  body: { slotIndex: 2, senderName: 'x', ornamentType: 'ball', content: 'hi', paper: 'gold' },
  headers: { 'x-forwarded-for': uniqueIp() },
});
check('非法信纸回退为默认 kraft', mBadPaper.status === 201 && mBadPaper.body?.message?.paper === 'kraft', JSON.stringify(mBadPaper.body?.message?.paper));
const mBadVoice = await api('POST', `/api/trees/${featCode}/messages`, {
  body: { slotIndex: 3, senderName: 'x', ornamentType: 'ball', content: 'hi', voiceUrl: '/uploads/../../etc/passwd' },
  headers: { 'x-forwarded-for': uniqueIp() },
});
check('非法语音地址返回 400', mBadVoice.status === 400, `${mBadVoice.status}`);
const mEmpty = await api('POST', `/api/trees/${featCode}/messages`, {
  body: { slotIndex: 3, senderName: 'x', ornamentType: 'ball', content: '' },
  headers: { 'x-forwarded-for': uniqueIp() },
});
check('完全空白返回 400', mEmpty.status === 400, `${mEmpty.status}`);

const featLocked = await api('GET', `/api/trees/${featCode}`, { token: featToken });
const featMsg = featLocked.body?.messages?.find((m) => m.slotIndex === 0);
check(
  '未解锁时树主也拿不到点歌 / 语音 / 正文',
  featMsg && !('song' in featMsg) && !('voiceUrl' in featMsg) && !('content' in featMsg) && featMsg.hasSong === true && featMsg.hasVoice === true && featMsg.fromTree === rlCode && featMsg.paper === 'snow',
  JSON.stringify(featMsg)
);

const rcBefore = await api('POST', `/api/trees/${featCode}/receipts`, { body: { tokens: [receipt, 'nope'] } });
const rcItem = rcBefore.body?.receipts?.[0];
check(
  '未解锁时回执只返回自己的祝福，不返回树主回应',
  rcBefore.body?.receipts?.length === 1 && rcItem?.replied === false && !('reply' in rcItem) && rcItem?.song?.title === '晴天' && rcItem?.voiceUrl === voiceOk.body.url,
  JSON.stringify(rcBefore.body)
);
const rcBad = await api('POST', `/api/trees/${featCode}/receipts`, { body: { tokens: 'not-array' } });
check('回执参数不合法返回空列表', rcBad.status === 200 && rcBad.body?.receipts?.length === 0);

const replyNoAuth = await api('POST', `/api/trees/${featCode}/messages/${mFull.body.message.id}/reply`, { body: { reaction: 'hug' } });
check('非树主回信返回 403', replyNoAuth.status === 403, `${replyNoAuth.status}`);
const replyLocked = await api('POST', `/api/trees/${featCode}/messages/${mFull.body.message.id}/reply`, { token: featToken, body: { reaction: 'hug' } });
check('未解锁时树主不能回信', replyLocked.status === 423, `${replyLocked.status}`);

// 7.8 Cloudflare 真实 IP：优先认 CF-Connecting-IP
const cfTree = await api('POST', '/api/trees', {
  body: { ownerName: 'CF测试', passcode: '1234' },
  headers: { 'x-forwarded-for': uniqueIp() },
});
const cfCode = cfTree.body?.treeCode;
const cfIp = uniqueIp();
let cfLimited = false;
for (let i = 0; i < 11; i += 1) {
  // 每次换不同的 XFF，但 CF 头相同 → 仍应按同一访客计数
  const r = await api('POST', `/api/trees/${cfCode}/messages`, {
    body: { slotIndex: i, senderName: 'cf', ornamentType: 'gift', content: `cf${i}` },
    headers: { 'x-forwarded-for': uniqueIp(), 'cf-connecting-ip': cfIp },
  });
  if (r.status === 429) cfLimited = true;
}
check('同一 CF-Connecting-IP 换 XFF 仍在第 11 次被限流', cfLimited);
const sharedXff = uniqueIp();
let cfFalsePositive = false;
for (let i = 0; i < 12; i += 1) {
  // 模拟 Tunnel：XFF 全是同一个本地地址，但 CF 头各不相同 → 不应误限流
  const r = await api('GET', `/api/trees/${cfCode}`, { headers: { 'x-forwarded-for': sharedXff, 'cf-connecting-ip': uniqueIp() } });
  if (r.status === 429) cfFalsePositive = true;
}
const cfPosts = [];
// 上面第 11 次（slot 10）被限流没挂上；从 10 开始连挂 12 个，超过单 IP 上限也不应被误伤
for (let i = 0; i < 12; i += 1) {
  const r = await api('POST', `/api/trees/${cfCode}/messages`, {
    body: { slotIndex: 10 + i, senderName: 'cf2', ornamentType: 'gift', content: `x${i}` },
    headers: { 'x-forwarded-for': sharedXff, 'cf-connecting-ip': uniqueIp() },
  });
  cfPosts.push(r.status);
}
check('同一出口不同 CF 访客互不影响', !cfFalsePositive && cfPosts.every((s) => s === 201), JSON.stringify(cfPosts));
const badCf = await api('GET', `/api/trees/${cfCode}`, { headers: { 'cf-connecting-ip': 'not-an-ip' } });
check('非法 CF-Connecting-IP 被忽略并正常响应', badCf.status === 200, `${badCf.status}`);

// 7.9 满 15 个自动翻页
const pgTree = await api('POST', '/api/trees', {
  body: { ownerName: '翻页测试', passcode: '1234' },
  headers: { 'x-forwarded-for': uniqueIp() },
});
const pgCode = pgTree.body?.treeCode;
const pgInit = await api('GET', `/api/trees/${pgCode}`);
check(
  'GET 返回分页参数 slotsPerPage / maxSlots / pageCount',
  pgInit.body?.slotsPerPage === 15 && pgInit.body?.maxSlots >= 30 && pgInit.body?.pageCount === 1 && pgInit.body?.openSlots === 15,
  JSON.stringify({ s: pgInit.body?.slotsPerPage, m: pgInit.body?.maxSlots, p: pgInit.body?.pageCount, o: pgInit.body?.openSlots })
);
const early = await api('POST', `/api/trees/${pgCode}/messages`, {
  body: { slotIndex: 15, senderName: '抢跑', ornamentType: 'gift', content: 'hi' },
  headers: { 'cf-connecting-ip': uniqueIp() },
});
check('第 1 页未挂满时不能挂第 2 页', early.status === 400, `${early.status}`);
const fillStatus = [];
for (let i = 0; i < 15; i += 1) {
  const r = await api('POST', `/api/trees/${pgCode}/messages`, {
    body: { slotIndex: i, senderName: `友${i}`, ornamentType: 'ball', content: `第${i}个` },
    headers: { 'cf-connecting-ip': uniqueIp() },
  });
  fillStatus.push(r.status);
}
check('挂满第 1 页 15 个', fillStatus.every((s) => s === 201), JSON.stringify(fillStatus));
const pgFull = await api('GET', `/api/trees/${pgCode}`);
check('挂满后 pageCount=2、openSlots=30', pgFull.body?.pageCount === 2 && pgFull.body?.openSlots === 30, JSON.stringify({ p: pgFull.body?.pageCount, o: pgFull.body?.openSlots }));
const p2 = await api('POST', `/api/trees/${pgCode}/messages`, {
  body: { slotIndex: 15, senderName: '第二页', ornamentType: 'gift', content: '翻页啦' },
  headers: { 'cf-connecting-ip': uniqueIp() },
});
check('挂满后可挂第 2 页（slotIndex=15）', p2.status === 201 && p2.body?.message?.slotIndex === 15, `${p2.status} ${JSON.stringify(p2.body)}`);
const skip = await api('POST', `/api/trees/${pgCode}/messages`, {
  body: { slotIndex: 30, senderName: '跳页', ornamentType: 'gift', content: 'hi' },
  headers: { 'cf-connecting-ip': uniqueIp() },
});
check('不能跳过第 2 页直接挂第 3 页', skip.status === 400, `${skip.status}`);
const weird = [];
for (const s of [-1, 99999, 1.5, '3a']) {
  const r = await api('POST', `/api/trees/${pgCode}/messages`, {
    body: { slotIndex: s, senderName: 'x', ornamentType: 'gift', content: 'hi' },
    headers: { 'cf-connecting-ip': uniqueIp() },
  });
  weird.push(r.status);
}
check('负数 / 超上限 / 小数 / 非数字槽位均返回 400', weird.every((s) => s === 400), JSON.stringify(weird));

// 7.10 树主改昵称 + 访客解锁前撤回 + 动态 OG/CSP 安全校验
const patchNameBad = await api('PATCH', `/api/trees/${featCode}`, { token: featToken, body: { ownerName: '   ' } });
check('树主改空昵称返回 400', patchNameBad.status === 400, `${patchNameBad.status}`);
const patchNameOk = await api('PATCH', `/api/trees/${featCode}`, { token: featToken, body: { ownerName: '小鹿&"2026"' } });
check('树主修改昵称返回 200', patchNameOk.status === 200 && patchNameOk.body?.tree?.ownerName === '小鹿&"2026"', JSON.stringify(patchNameOk.body));

// 访客解锁前撤回（凭 receiptToken）
const wdNoToken = await api('DELETE', `/api/trees/${featCode}/messages/${mFull.body.message.id}/mine`);
check('无回执凭证撤回返回 403', wdNoToken.status === 403, `${wdNoToken.status}`);
const wdWrongToken = await api('DELETE', `/api/trees/${featCode}/messages/${mFull.body.message.id}/mine`, {
  headers: { 'x-receipt-token': '0'.repeat(32) },
});
check('错误回执凭证撤回返回 403', wdWrongToken.status === 403, `${wdWrongToken.status}`);
const wdOk = await api('DELETE', `/api/trees/${featCode}/messages/${mFull.body.message.id}/mine`, {
  headers: { 'x-receipt-token': receipt },
});
check('解锁前凭正确回执撤回返回 200', wdOk.status === 200 && wdOk.body?.deletedId === mFull.body.message.id, `${wdOk.status}`);
const wdAgain = await api('DELETE', `/api/trees/${featCode}/messages/${mFull.body.message.id}/mine`, {
  headers: { 'x-receipt-token': receipt },
});
check('已撤回挂件再次撤回返回 404', wdAgain.status === 404, `${wdAgain.status}`);

// 动态注入 <title> / og:title HTML 转义 + CSP 响应头检查
const htmlRes = await fetch(`${BASE}/t/${featCode}`);
const htmlText = await htmlRes.text();
const csp = htmlRes.headers.get('content-security-policy') || '';
check('响应包含安全的 CSP 头并放行 data/blob 图片与媒体', csp.includes("img-src 'self' data: blob:") && csp.includes("media-src 'self' blob:"), csp);
check(
  'GET /t/:code 动态注入并转义了树主昵称（防反射 XSS）',
  htmlText.includes('<title>小鹿&amp;&quot;2026&quot; 的圣诞树') && !htmlText.includes('小鹿&"2026"'),
  htmlText.match(/<title>[^<]*<\/title>/)?.[0] || 'no-title'
);

// 7.11 查树 404 防枚举限流（同一 IP 连续猜不存在树号触发 429，不误伤其他 IP）
const enumIp = uniqueIp();
let enumLimited = false;
for (let i = 0; i < 32; i += 1) {
  const code = String(999000 + i);
  const r = await api('GET', `/api/trees/${code}`, { headers: { 'cf-connecting-ip': enumIp } });
  if (r.status === 429) {
    enumLimited = true;
    break;
  }
}
check('连续探测不存在树号触发 429 防枚举限流', enumLimited);
const otherIpOk = await api('GET', `/api/trees/${featCode}`, { headers: { 'cf-connecting-ip': uniqueIp() } });
check('防枚举限流不误伤正常访客 IP', otherIpOk.status === 200, `${otherIpOk.status}`);

// 8. 异常路径
const notFound = await api('GET', '/api/trees/000000');
check('不存在的树返回 404', notFound.status === 404);
const badCode = await api('GET', '/api/trees/abc');
check('非法树号返回 400', badCode.status === 400);
const unknownApi = await api('GET', '/api/nope');
check('未知接口返回 404 JSON', unknownApi.status === 404 && unknownApi.body?.ok === false);

console.log(`\n结果：${passed} 通过，${failed} 失败\n`);
process.exit(failed ? 1 : 0);
