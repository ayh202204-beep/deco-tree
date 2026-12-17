// 极简 API 封装：同源请求，树主身份通过 x-owner-token 头传递
export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const JSON_TIMEOUT_MS = 15_000;
const UPLOAD_TIMEOUT_MS = 45_000;

function withTimeout(parentSignal, ms) {
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, ms);
  const onParentAbort = () => ctrl.abort();
  if (parentSignal) {
    if (parentSignal.aborted) ctrl.abort();
    else parentSignal.addEventListener('abort', onParentAbort, { once: true });
  }
  return {
    signal: ctrl.signal,
    isTimedOut: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      if (parentSignal) parentSignal.removeEventListener('abort', onParentAbort);
    },
  };
}

async function request(method, url, { body, token, headers: extraHeaders, signal, timeoutMs = JSON_TIMEOUT_MS } = {}) {
  const headers = { ...(extraHeaders || {}) };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['x-owner-token'] = token;

  const t = withTimeout(signal, timeoutMs);
  let res;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: t.signal,
    });
  } catch (err) {
    if (t.isTimedOut()) throw new ApiError('请求超时了，网络有点慢，请重试', 408);
    if (err?.name === 'AbortError') throw err;
    throw new ApiError('网络开小差了，检查一下网络再试', 0);
  } finally {
    t.cleanup();
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* 非 JSON 响应 */
  }

  if (!res.ok || data?.ok === false) {
    throw new ApiError(data?.error || `请求失败（${res.status}）`, res.status);
  }
  return data;
}

export const api = {
  createTree: (payload) => request('POST', '/api/trees', { body: payload }),
  getTree: (code, token, signal) =>
    request('GET', `/api/trees/${encodeURIComponent(code)}`, { token, signal }),
  verifyOwner: (code, passcode) =>
    request('POST', `/api/trees/${encodeURIComponent(code)}/verify`, { body: { passcode } }),
  postMessage: (code, payload) =>
    request('POST', `/api/trees/${encodeURIComponent(code)}/messages`, { body: payload }),
  deleteMessage: (code, id, token) =>
    request('DELETE', `/api/trees/${encodeURIComponent(code)}/messages/${id}`, { token }),
  // 访客在解锁前凭回执令牌撤回自己挂上的祝福
  withdrawMessage: (code, id, receiptToken) =>
    request('DELETE', `/api/trees/${encodeURIComponent(code)}/messages/${id}/mine`, {
      headers: { 'x-receipt-token': receiptToken },
    }),
  updateTree: (code, payload, token) =>
    request('PATCH', `/api/trees/${encodeURIComponent(code)}`, { body: payload, token }),
  // 树主拆信后贴贴纸 / 写回信
  replyMessage: (code, id, payload, token) =>
    request('POST', `/api/trees/${encodeURIComponent(code)}/messages/${id}/reply`, { body: payload, token }),
  // 发送者用本地保存的回执令牌查询树主是否回应
  checkReceipts: (code, tokens) =>
    request('POST', `/api/trees/${encodeURIComponent(code)}/receipts`, { body: { tokens } }),

  // 上传祝福图片（multipart，单张 ≤5MB）
  uploadImage: (code, file) => uploadMedia(code, file, ''),
  // 上传语音祝福（kind=voice，≤5MB）
  uploadVoice: (code, file) => uploadMedia(code, file, '?kind=voice'),
};

async function uploadMedia(code, file, query) {
  const fd = new FormData();
  fd.append('file', file);
  const t = withTimeout(null, UPLOAD_TIMEOUT_MS);
  let res;
  try {
    res = await fetch(`/api/trees/${encodeURIComponent(code)}/uploads${query}`, {
      method: 'POST',
      body: fd,
      signal: t.signal,
    });
  } catch {
    if (t.isTimedOut()) throw new ApiError('上传超时了，换张小一点的图或稍后重试', 408);
    throw new ApiError('网络开小差了，检查一下网络再试', 0);
  } finally {
    t.cleanup();
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* 非 JSON */
  }
  if (!res.ok || data?.ok === false) {
    throw new ApiError(data?.error || `上传失败（${res.status}）`, res.status);
  }
  return data;
}
