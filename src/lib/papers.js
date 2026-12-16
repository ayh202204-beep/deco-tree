// 拆开后的信纸主题（与后端 PAPER_TYPES 保持一致）
// 具体配色见 styles/base.css 中的 .paper-* 类
export const PAPERS = [
  { id: 'kraft', name: '牛皮纸', desc: '暖冬' },
  { id: 'snow', name: '蓝雪夜', desc: '清冷' },
  { id: 'plaid', name: '红绿格纹', desc: '复古' },
  { id: 'polaroid', name: '拍立得', desc: '手账' },
];

// 树主拆信后的回应贴纸（与后端 REACTION_TYPES 保持一致）
export const REACTIONS = [
  { id: 'tears', emoji: '🥲', label: '泪目' },
  { id: 'laugh', emoji: '😂', label: '笑死' },
  { id: 'hug', emoji: '🤗', label: '抱抱' },
  { id: 'heart', emoji: '💖', label: '比心' },
  { id: 'warm', emoji: '🕯️', label: '好暖' },
];

const paperMap = Object.fromEntries(PAPERS.map((p) => [p.id, p]));
const reactionMap = Object.fromEntries(REACTIONS.map((r) => [r.id, r]));

export function getPaper(id) {
  return paperMap[id] || PAPERS[0];
}

export function getReaction(id) {
  return reactionMap[id] || null;
}
