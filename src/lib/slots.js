// 槽位坐标系说明
// xt / yt —— 相对「树身容器」的百分比（树图 tree.png 2873x4096，宽高比 0.7014）
// 主页面：.tree-zone 宽 505u × 高 720u（对应 750x1334 画布中的 122.5..627.5 / 420..1140）
// px / py —— 海报 750x1334 画布上的百分比，供 PosterModal 直接绝对定位
//
// 金字塔排布：1-2-3-4-5 共 15 个互斥槽位
// 同层 left 间距 = 18%，层间 top 间距 = 12%
const RAW = [
  // 第 1 层（1 个，避开树顶挂件区域）
  [50, 23],
  // 第 2 层（2 个）
  [41, 35],
  [59, 35],
  // 第 3 层（3 个）
  [32, 47],
  [50, 47],
  [68, 47],
  // 第 4 层（4 个）
  [23, 59],
  [41, 59],
  [59, 59],
  [77, 59],
  // 第 5 层（5 个）
  [14, 71],
  [32, 71],
  [50, 71],
  [68, 71],
  [86, 71],
];

// 海报画布参数（与 PosterModal 中 .p-tree 的定位保持一致）
const P_TREE_LEFT = 122.5;
const P_TREE_TOP = 420;
const P_TREE_W = 505;
const P_TREE_H = 720;
const CANVAS_W = 750;
const CANVAS_H = 1334;

export const SLOTS = RAW.map(([xt, yt], index) => ({
  index,
  xt,
  yt,
  px: +(((P_TREE_LEFT + (xt / 100) * P_TREE_W) / CANVAS_W) * 100).toFixed(3),
  py: +(((P_TREE_TOP + (yt / 100) * P_TREE_H) / CANVAS_H) * 100).toFixed(3),
}));

export const SLOT_COUNT = SLOTS.length;

/** 全局 slotIndex -> { page: 0..N, local: 0..14, slot: SLOTS[local] } */
export function resolveSlot(slotIndex) {
  const idx = Math.max(0, Number(slotIndex) || 0);
  const page = Math.floor(idx / SLOT_COUNT);
  const local = idx % SLOT_COUNT;
  return { page, local, slot: SLOTS[local] };
}
