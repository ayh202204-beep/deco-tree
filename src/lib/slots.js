// 槽位坐标系说明
// xt / yt —— 相对「树身容器」的百分比（树图 tree.png 2873x4096，宽高比 0.7014）
// 主页面：.tree-zone 宽 505u × 高 720u（对应 750x1334 画布中的 122.5..627.5 / 420..1140）
// px / py —— 海报 750x1334 画布上的百分比，供 PosterModal 直接绝对定位
const RAW = [
  // 第 1 层（树尖下）
  [50.0, 16.0],
  // 第 2 层
  [45.5, 25.0],
  [56.5, 25.0],
  // 第 3 层
  [38.0, 36.0],
  [50.0, 36.0],
  [62.0, 36.0],
  // 第 4 层
  [30.0, 47.0],
  [43.0, 47.0],
  [56.0, 47.0],
  [69.0, 47.0],
  // 第 5 层
  [27.0, 58.0],
  [40.0, 58.0],
  [53.0, 58.0],
  [66.0, 58.0],
  [79.0, 58.0],
  // 第 6 层
  [24.0, 69.0],
  [37.0, 69.0],
  [50.0, 69.0],
  [63.0, 69.0],
  [76.0, 69.0],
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

// 海报里挂件圆点半径（与 .p-orn 尺寸配套）
export const POSTER_SLOT_DIAMETER = 62;
