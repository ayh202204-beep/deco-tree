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
  fd.append('image', new Blob([file], { type }), filename);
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
const patchPass = await api('PATCH', `/api/trees/${treeCode}`, { token: ownerToken, body: { passcode: '8899' } });
const rotatedToken = patchPass.body?.ownerToken;
check(
  '树主修改口令返回 200 并轮换 token',
  patchPass.status === 200 && typeof rotatedToken === 'string' && rotatedToken !== ownerToken,
  JSON.stringify(patchPass.body)
);
const oldTokenPatch = await api('PATCH', `/api/trees/${treeCode}`, { token: ownerToken, body: { topperType: 'star' } });
check('旧 token 在改口令后立即失效', oldTokenPatch.status === 403, `${oldTokenPatch.status}`);
const newTokenPatch = await api('PATCH', `/api/trees/${treeCode}`, { token: rotatedToken, body: { topperType: 'angel' } });
check('新 token 可继续管理树', newTokenPatch.status === 200, `${newTokenPatch.status}`);
const verifyNew = await api('POST', `/api/trees/${treeCode}/verify`, { body: { passcode: '8899' } });
check('新口令可找回且返回轮换后的 token', verifyNew.status === 200 && verifyNew.body?.ownerToken === rotatedToken, `${verifyNew.status}`);

// 8. 异常路径
const notFound = await api('GET', '/api/trees/000000');
check('不存在的树返回 404', notFound.status === 404);
const badCode = await api('GET', '/api/trees/abc');
check('非法树号返回 400', badCode.status === 400);
const unknownApi = await api('GET', '/api/nope');
check('未知接口返回 404 JSON', unknownApi.status === 404 && unknownApi.body?.ok === false);

console.log(`\n结果：${passed} 通过，${failed} 失败\n`);
process.exit(failed ? 1 : 0);
