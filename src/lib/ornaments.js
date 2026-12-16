// 树顶挂件 & 树身挂件清单（与后端白名单保持一致）
// 树身挂件：原仓库白边贴纸素材 + Microsoft Fluent Emoji 3D 素材（MIT，github.com/microsoft/fluentui-emoji）
export const TOPPERS = [
  { id: 'snowman', name: '雪人', art: '/art/topper_snowman.svg' },
  { id: 'star', name: '星星', art: '/art/topper_star.svg' },
  { id: 'angel', name: '天使', art: '/art/topper_angel.svg' },
  { id: 'reindeer', name: '驯鹿', art: '/art/topper_reindeer.svg' },
  { id: 'hat', name: '圣诞帽', art: '/hat.png' },
  { id: 'santa', name: '圣诞老人', art: '/emoji/t_santa.png' },
  { id: 'mrs_claus', name: '圣诞奶奶', art: '/emoji/t_mrs_claus.png' },
  { id: 'elf', name: '小精灵', art: '/emoji/t_elf.png' },
  { id: 'bell', name: '铃铛', art: '/emoji/t_bell.png' },
  { id: 'moon', name: '弯月', art: '/emoji/t_moon.png' },
];

export const ORNAMENT_GROUPS = [
  { id: 'xmas', name: '圣诞' },
  { id: 'animal', name: '动物' },
  { id: 'sweet', name: '甜蜜' },
  { id: 'sky', name: '星空' },
];

export const ORNAMENTS = [
  { id: 'ball', name: '彩球', art: '/icons/ball.webp', group: 'xmas' },
  { id: 'snowflake', name: '雪花', art: '/icons/snowflake.webp', group: 'xmas' },
  { id: 'gift', name: '礼物盒', art: '/icons/gift.webp', group: 'xmas' },
  { id: 'gingerbread', name: '姜饼人', art: '/icons/gingerbread.webp', group: 'xmas' },
  { id: 'glove', name: '手套', art: '/icons/glove.webp', group: 'xmas' },
  { id: 'mistletoe', name: '槲寄生', art: '/icons/mistletoe.webp', group: 'xmas' },
  { id: 'ribbon', name: '蝴蝶结', art: '/icons/ribbon.webp', group: 'xmas' },
  { id: 'xmas_tree', name: '圣诞树', art: '/emoji/o_xmas_tree.png', group: 'xmas' },
  { id: 'santa', name: '圣诞老人', art: '/emoji/o_santa.png', group: 'xmas' },
  { id: 'mrs_claus', name: '圣诞奶奶', art: '/emoji/o_mrs_claus.png', group: 'xmas' },
  { id: 'snowman', name: '雪人', art: '/emoji/o_snowman.png', group: 'xmas' },
  { id: 'deer', name: '小鹿', art: '/emoji/o_deer.png', group: 'xmas' },
  { id: 'elf', name: '小精灵', art: '/emoji/o_elf.png', group: 'xmas' },
  { id: 'angel', name: '小天使', art: '/emoji/o_angel.png', group: 'xmas' },
  { id: 'candle', name: '蜡烛', art: '/emoji/o_candle.png', group: 'xmas' },
  { id: 'bell', name: '铃铛', art: '/emoji/o_bell.png', group: 'xmas' },
  { id: 'sock', name: '袜子', art: '/emoji/o_sock.png', group: 'xmas' },
  { id: 'sled', name: '雪橇', art: '/emoji/o_sled.png', group: 'xmas' },
  { id: 'sparkler', name: '仙女棒', art: '/emoji/o_sparkler.png', group: 'xmas' },
  { id: 'crown', name: '皇冠', art: '/emoji/o_crown.png', group: 'xmas' },
  { id: 'moon', name: '弯月', art: '/emoji/o_moon.png', group: 'sky' },
  { id: 'meteor', name: '流星', art: '/emoji/o_meteor.png', group: 'sky' },
  { id: 'sparkle', name: '星光', art: '/emoji/o_sparkle.png', group: 'sky' },
  { id: 'rainbow', name: '彩虹', art: '/emoji/o_rainbow.png', group: 'sky' },
  { id: 'rocket', name: '火箭', art: '/emoji/o_rocket.png', group: 'sky' },
  { id: 'balloon', name: '气球', art: '/emoji/o_balloon.png', group: 'sky' },
  { id: 'party', name: '礼花', art: '/emoji/o_party.png', group: 'sky' },
  { id: 'heart', name: '爱心', art: '/emoji/o_heart.png', group: 'sweet' },
  { id: 'loveletter', name: '情书', art: '/emoji/o_loveletter.png', group: 'sweet' },
  { id: 'gem', name: '宝石', art: '/emoji/o_gem.png', group: 'sweet' },
  { id: 'crystalball', name: '水晶球', art: '/icons/crystalball.webp', group: 'sweet' },
  { id: 'cocoa', name: '热可可', art: '/emoji/o_cocoa.png', group: 'sweet' },
  { id: 'lollipop', name: '棒棒糖', art: '/emoji/o_lollipop.png', group: 'sweet' },
  { id: 'doughnut', name: '甜甜圈', art: '/emoji/o_doughnut.png', group: 'sweet' },
  { id: 'cookie', name: '饼干', art: '/emoji/o_cookie.png', group: 'sweet' },
  { id: 'cupcake', name: '纸杯蛋糕', art: '/icons/cupcake.webp', group: 'sweet' },
  { id: 'unicorn', name: '独角兽', art: '/emoji/o_unicorn.png', group: 'animal' },
  { id: 'pig', name: '小猪', art: '/icons/pig.webp', group: 'animal' },
  { id: 'secret', name: '金猪', art: '/icons/secret.webp', group: 'animal' },
  { id: 'teddy', name: '小熊', art: '/emoji/o_teddy.png', group: 'animal' },
  { id: 'penguin', name: '企鹅', art: '/emoji/o_penguin.png', group: 'animal' },
  { id: 'polarbear', name: '北极熊', art: '/emoji/o_polarbear.png', group: 'animal' },
  { id: 'cat', name: '小猫', art: '/emoji/o_cat.png', group: 'animal' },
  { id: 'dog', name: '小狗', art: '/emoji/o_dog.png', group: 'animal' },
  { id: 'fox', name: '狐狸', art: '/emoji/o_fox.png', group: 'animal' },
  { id: 'panda', name: '熊猫', art: '/emoji/o_panda.png', group: 'animal' },
  { id: 'koala', name: '考拉', art: '/emoji/o_koala.png', group: 'animal' },
  { id: 'owl', name: '猫头鹰', art: '/emoji/o_owl.png', group: 'animal' },
  { id: 'frog', name: '青蛙', art: '/emoji/o_frog.png', group: 'animal' },
  { id: 'butterfly', name: '蝴蝶', art: '/emoji/o_butterfly.png', group: 'animal' },
  { id: 'rose', name: '玫瑰', art: '/emoji/o_rose.png', group: 'animal' },
  { id: 'sunflower', name: '向日葵', art: '/emoji/o_sunflower.png', group: 'animal' },
];

export function ornamentsOfGroup(groupId) {
  return ORNAMENTS.filter((o) => o.group === groupId);
}

const topperMap = Object.fromEntries(TOPPERS.map((t) => [t.id, t]));
const ornamentMap = Object.fromEntries(ORNAMENTS.map((o) => [o.id, o]));

export function getTopper(id) {
  return topperMap[id] || TOPPERS[0];
}

export function getOrnament(id) {
  return ornamentMap[id] || ORNAMENTS[0];
}
