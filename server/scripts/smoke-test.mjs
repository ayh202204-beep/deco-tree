/**
 * 后端接口冒烟测试：node scripts/smoke-test.mjs [baseUrl]
 * 覆盖：建树 / 查询时间锁 / 挂祝福 / 限流 / XSS 清洗 / 越权删除 / 口令找回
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
const postIp = uniqueIp();
const ipHeader = { 'x-forwarded-for': postIp };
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

// 3. 槽位冲突
const dup = await api('POST', `/api/trees/${treeCode}/messages`, {
  body: { slotIndex: 3, senderName: '路人', ornamentType: 'glove', content: '占坑' },
  headers: { 'x-forwarded-for': uniqueIp() },
});
check('同槽位重复挂返回 409', dup.status === 409, `${dup.status} ${JSON.stringify(dup.body)}`);

// 4. 校验
const tooLong = await api('POST', `/api/trees/${treeCode}/messages`, {
  body: { slotIndex: 4, senderName: '路人', ornamentType: 'glove', content: '字'.repeat(301) },
  headers: { 'x-forwarded-for': uniqueIp() },
});
check('超过 300 字返回 400', tooLong.status === 400, `${tooLong.status}`);
const badSlot = await api('POST', `/api/trees/${treeCode}/messages`, {
  body: { slotIndex: 20, senderName: '路人', ornamentType: 'glove', content: 'hi' },
  headers: { 'x-forwarded-for': uniqueIp() },
});
check('槽位越界返回 400', badSlot.status === 400, `${badSlot.status}`);
const badOrn = await api('POST', `/api/trees/${treeCode}/messages`, {
  body: { slotIndex: 4, senderName: '路人', ornamentType: 'bomb', content: 'hi' },
  headers: { 'x-forwarded-for': uniqueIp() },
});
check('非法挂件类型返回 400', badOrn.status === 400, `${badOrn.status}`);

// 5. 限流：同一 IP 每分钟 5 次
let limited = false;
for (let i = 0; i < 6; i += 1) {
  const r = await api('POST', `/api/trees/${treeCode}/messages`, {
    body: { slotIndex: 10 + i, senderName: '刷屏机', ornamentType: 'gift', content: `第${i}条` },
    headers: { 'x-forwarded-for': postIp },
  });
  if (r.status === 429) limited = true;
}
check('单 IP 第 6 次触发 429 限流', limited);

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

// 8. 异常路径
const notFound = await api('GET', '/api/trees/000000');
check('不存在的树返回 404', notFound.status === 404);
const badCode = await api('GET', '/api/trees/abc');
check('非法树号返回 400', badCode.status === 400);
const unknownApi = await api('GET', '/api/nope');
check('未知接口返回 404 JSON', unknownApi.status === 404 && unknownApi.body?.ok === false);

console.log(`\n结果：${passed} 通过，${failed} 失败\n`);
process.exit(failed ? 1 : 0);
