// 极简 API 封装：同源请求，树主身份通过 x-owner-token 头传递
export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(method, url, { body, token, signal } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['x-owner-token'] = token;

  let res;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError('网络开小差了，检查一下网络再试', 0);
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
  let res;
  try {
    res = await fetch(`/api/trees/${encodeURIComponent(code)}/uploads${query}`, {
      method: 'POST',
      body: fd,
    });
  } catch {
    throw new ApiError('网络开小差了，检查一下网络再试', 0);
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
