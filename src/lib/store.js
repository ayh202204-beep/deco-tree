// 本机保存"我是哪棵树的树主"：treeCode -> ownerToken
const TOKEN_KEY = 'deco_owner_tokens';
const MY_TREES_KEY = 'deco_my_trees';
const LOCK_KEY = 'deco_owner_verified';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 微信隐私模式可能禁写，忽略 */
  }
}

export function getOwnerToken(code) {
  const map = readJson(TOKEN_KEY, {});
  return map[code] || '';
}

export function saveOwnerToken(code, token) {
  const map = readJson(TOKEN_KEY, {});
  map[code] = token;
  writeJson(TOKEN_KEY, map);
}

export function removeOwnerToken(code) {
  const map = readJson(TOKEN_KEY, {});
  delete map[code];
  writeJson(TOKEN_KEY, map);
  const list = readJson(MY_TREES_KEY, []).filter((t) => t.code !== code);
  writeJson(MY_TREES_KEY, list);
}

export function getMyTrees() {
  return readJson(MY_TREES_KEY, []);
}

export function saveMyTree(tree) {
  const list = readJson(MY_TREES_KEY, []).filter((t) => t.code !== tree.code);
  list.unshift({ code: tree.code, ownerName: tree.ownerName, topperType: tree.topperType, at: Date.now() });
  writeJson(MY_TREES_KEY, list.slice(0, 10));
}

export function hasVerifiedFlag(code) {
  const map = readJson(LOCK_KEY, {});
  return Boolean(map[code]);
}

export function setVerifiedFlag(code) {
  const map = readJson(LOCK_KEY, {});
  map[code] = Date.now();
  writeJson(LOCK_KEY, map);
}
