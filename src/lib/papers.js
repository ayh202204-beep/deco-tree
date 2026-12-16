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
  { id: 'tears', img: '/emoji/r_tears.png', label: '泪目' },
  { id: 'laugh', img: '/emoji/r_laugh.png', label: '笑死' },
  { id: 'hug', img: '/emoji/r_hug.png', label: '抱抱' },
  { id: 'heart', img: '/emoji/r_heart.png', label: '比心' },
  { id: 'warm', img: '/emoji/r_warm.png', label: '好暖' },
  { id: 'wow', img: '/emoji/r_wow.png', label: '绝了' },
  { id: 'cry', img: '/emoji/r_cry.png', label: '哭死' },
  { id: 'thanks', img: '/emoji/r_thanks.png', label: '谢谢' },
  { id: 'party', img: '/emoji/r_party.png', label: '太棒了' },
];

const paperMap = Object.fromEntries(PAPERS.map((p) => [p.id, p]));
const reactionMap = Object.fromEntries(REACTIONS.map((r) => [r.id, r]));

export function getPaper(id) {
  return paperMap[id] || PAPERS[0];
}

export function getReaction(id) {
  return reactionMap[id] || null;
}
