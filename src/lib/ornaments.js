// 树顶挂件 & 树身挂件清单（与后端白名单保持一致）
// 树身挂件复用原仓库 public/icons/*.png 的白边贴纸素材
export const TOPPERS = [
  { id: 'snowman', name: '雪人', art: '/art/topper_snowman.svg' },
  { id: 'star', name: '星星', art: '/art/topper_star.svg' },
  { id: 'angel', name: '天使', art: '/art/topper_angel.svg' },
  { id: 'reindeer', name: '驯鹿', art: '/art/topper_reindeer.svg' },
  { id: 'hat', name: '圣诞帽', art: '/hat.png' },
];

export const ORNAMENTS = [
  { id: 'ball', name: '彩球', art: '/icons/ball.png' },
  { id: 'snowflake', name: '雪花', art: '/icons/snowflake.png' },
  { id: 'gift', name: '礼物盒', art: '/icons/gift.png' },
  { id: 'gingerbread', name: '姜饼人', art: '/icons/gingerbread.png' },
  { id: 'glove', name: '手套', art: '/icons/glove.png' },
  { id: 'mistletoe', name: '槲寄生', art: '/icons/mistletoe.png' },
  { id: 'ribbon', name: '蝴蝶结', art: '/icons/ribbon.png' },
  { id: 'cupcake', name: '纸杯蛋糕', art: '/icons/cupcake.png' },
  { id: 'crystalball', name: '水晶球', art: '/icons/crystalball.png' },
  { id: 'pig', name: '小猪', art: '/icons/pig.png' },
  { id: 'secret', name: '金猪', art: '/icons/secret.png' },
];

const topperMap = Object.fromEntries(TOPPERS.map((t) => [t.id, t]));
const ornamentMap = Object.fromEntries(ORNAMENTS.map((o) => [o.id, o]));

export function getTopper(id) {
  return topperMap[id] || TOPPERS[0];
}

export function getOrnament(id) {
  return ornamentMap[id] || ORNAMENTS[0];
}
