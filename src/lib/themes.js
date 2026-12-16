// 冬夜皮肤（与后端 THEME_TYPES 保持一致）
export const THEMES = [
  { id: 'aurora', name: '极光雪夜', desc: '经典蓝夜极光', bg: '/art/bg.svg' },
  { id: 'hearth', name: '暖橙炉火', desc: '温暖琥珀色调', bg: '/art/bg_hearth.svg' },
  { id: 'dusk', name: '梦幻晚霞', desc: '粉紫黄昏暮色', bg: '/art/bg_dusk.svg' },
];

// 树主提问的预设模板：不知道写什么时点一下即可
export const PROMPT_PRESETS = [
  '2026 年你对我印象最深的一件事是？',
  '匿名夸我一句，或者吐槽我一个缺点',
  '帮我许一个明年的愿望',
  '说一件明年想和我一起做的事',
  '用三个词形容你眼里的我',
  '留下你今年最喜欢的一句歌词',
];

export const DEFAULT_PROMPT = '';

const themeMap = Object.fromEntries(THEMES.map((t) => [t.id, t]));

export function getTheme(id) {
  return themeMap[id] || THEMES[0];
}
