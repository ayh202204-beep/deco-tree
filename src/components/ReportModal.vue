<template>
  <teleport to="body">
    <transition name="pm">
      <div v-if="visible" class="pm-mask" role="dialog" aria-modal="true" aria-label="我的圣诞拆信报告" @click.self="close">
        <div class="pm-card">
          <div class="pm-imgwrap">
            <img v-if="imgUrl" :src="imgUrl" class="pm-img" alt="圣诞拆信报告，长按保存" />
            <div v-else class="pm-loading">
              <span class="pm-spinner"></span>
              <span>{{ error ? error : '正在整理这一年的心意…' }}</span>
            </div>
          </div>
          <p v-if="imgUrl" class="pm-tip">微信内长按图片保存，留作今年冬天的纪念</p>
          <div class="pm-actions">
            <button v-if="imgUrl && !isWeChat" class="btn btn-primary pm-btn" type="button" @click="saveFile">
              下载报告
            </button>
            <button class="btn btn-secondary pm-btn" type="button" @click="close">{{ imgUrl ? '返回圣诞树' : '关闭' }}</button>
          </div>
        </div>
      </div>
    </transition>
  </teleport>

  <!-- 导出节点：固定离屏 750x1334，高不透明底色 + 栅格化 SVG -->
  <div ref="nodeRef" class="report-node" aria-hidden="true">
    <img class="r-bg" :src="bgSrc" width="750" height="1334" alt="" />
    <div class="r-dim"></div>

    <div class="r-head">
      <span class="r-avatar">{{ (tree.ownerName || '圣').slice(0, 1) }}</span>
      <div>
        <p class="r-owner">{{ tree.ownerName }} 的圣诞树</p>
        <p class="r-sub">{{ year }} 平安夜拆信记录</p>
      </div>
    </div>

    <div class="r-hero">
      <p class="r-hero-label">今年冬天，一共收到</p>
      <p class="r-hero-num">{{ stats.total }}<span>份祝福</span></p>
      <p class="r-hero-sub">
        {{ stats.anonCount }} 份匿名悄悄话 · 共 {{ stats.words }} 字 · {{ stats.songs }} 首歌 · {{ stats.voices }} 段语音
      </p>
    </div>

    <div class="r-grid">
      <div class="r-stat">
        <p class="r-stat-label">最早挂上枝头</p>
        <p class="r-stat-value">{{ stats.earliest }}</p>
      </div>
      <div class="r-stat">
        <p class="r-stat-label">写得最长的一封</p>
        <p class="r-stat-value">{{ stats.longestLen }}<span class="r-unit">字</span></p>
        <p class="r-stat-note">来自 {{ stats.longestBy }}</p>
      </div>
      <div class="r-stat">
        <p class="r-stat-label">最受欢迎的挂件</p>
        <p class="r-stat-value r-stat-orn">
          <img v-if="stats.popularArt" :src="stats.popularArt" width="42" height="42" alt="" />{{ stats.popular }}
        </p>
      </div>
      <div class="r-stat">
        <p class="r-stat-label">树上彩灯</p>
        <p class="r-stat-value">
          <template v-if="stats.total >= 15">满树全亮</template>
          <template v-else>{{ stats.total }}<span class="r-unit">/ 15</span></template>
        </p>
        <p v-if="stats.pages > 1" class="r-stat-note">挂满 {{ stats.pages }} 页枝头</p>
      </div>
    </div>

    <div v-if="stats.excerpt" class="r-quote">
      <p class="r-quote-mark">“</p>
      <p class="r-quote-text">{{ stats.excerpt }}</p>
      <p class="r-quote-by">— {{ stats.longestBy }}</p>
    </div>

    <div class="r-foot">
      <div class="r-qr"><img v-if="qrUrl" :src="qrUrl" width="116" height="116" alt="" /></div>
      <div class="r-foot-text">
        <p class="r-foot-main">谢谢你把心意挂在树上</p>
        <p class="r-foot-sub">圣诞树留言箱 · 树号 {{ tree.treeCode }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { getOrnament } from '../lib/ornaments.js';
import { getTheme } from '../lib/themes.js';
import { captureNode, downloadDataUrl, rasterizeSvg } from '../lib/capture.js';

const props = defineProps({
  visible: { type: Boolean, default: false },
  tree: { type: Object, default: () => ({}) },
  messages: { type: Array, default: () => [] },
});

const emit = defineEmits(['close']);

const nodeRef = ref(null);
const imgUrl = ref('');
const qrUrl = ref('');
const bgSrc = ref('/art/bg.svg');
const error = ref('');
let generating = false;
const isWeChat = typeof navigator !== 'undefined' && /MicroMessenger/i.test(navigator.userAgent || '');

function saveFile() {
  downloadDataUrl(imgUrl.value, `deco-report-${props.tree?.treeCode || year}.jpg`);
}

const year = new Date().getFullYear();

const stats = computed(() => {
  const list = props.messages || [];
  const total = list.length;
  const pages = Math.max(1, Math.ceil(total / 15));
  const anonCount = list.filter((m) => m.anonymous).length;
  const words = list.reduce((sum, m) => sum + [...(m.content || '')].length, 0);
  const songs = list.filter((m) => m.song).length;
  const voices = list.filter((m) => m.voiceUrl).length;

  let earliest = '—';
  if (list.length) {
    const first = [...list].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))[0];
    earliest = first.anonymous ? '匿名朋友' : first.senderName;
  }

  let longestBy = '—';
  let longestLen = 0;
  let excerpt = '';
  for (const m of list) {
    const len = [...(m.content || '')].length;
    if (len > longestLen) {
      longestLen = len;
      longestBy = m.anonymous ? '一位匿名朋友' : m.senderName;
      excerpt = [...(m.content || '')].slice(0, 52).join('') + (len > 52 ? '…' : '');
    }
  }

  const counts = new Map();
  for (const m of list) counts.set(m.ornamentType, (counts.get(m.ornamentType) || 0) + 1);
  let popular = '—';
  let popularArt = '';
  if (counts.size) {
    const [id] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    popular = getOrnament(id).name;
    popularArt = getOrnament(id).art;
  }

  return { total, pages, anonCount, words, songs, voices, earliest, longestBy, longestLen, excerpt, popular, popularArt };
});

function close() {
  emit('close');
}
function onKeydown(e) {
  if (e.key === 'Escape') close();
}

async function generate() {
  if (generating) return;
  generating = true;
  error.value = '';
  imgUrl.value = '';
  try {
    const { default: QRCode } = await import('qrcode');
    const url = `${window.location.origin}/t/${props.tree.treeCode}`;
    const [qr, bgPng] = await Promise.all([
      QRCode.toDataURL(url, {
        width: 300,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#111827', light: '#ffffff' },
      }),
      rasterizeSvg(getTheme(props.tree?.theme).bg, 750, 1334),
    ]);
    qrUrl.value = qr;
    bgSrc.value = bgPng;
    await nextTick();
    imgUrl.value = await captureNode(nodeRef.value, {
      width: 750,
      height: 1334,
      background: '#0b1220',
      type: 'image/jpeg',
      quality: 0.92,
    });
  } catch (err) {
    console.error('[report] generate failed', err);
    error.value = '报告生成失败，请关闭重试';
  } finally {
    generating = false;
  }
}

watch(
  () => props.visible,
  (open) => {
    if (open) {
      document.addEventListener('keydown', onKeydown);
      generate();
    } else {
      document.removeEventListener('keydown', onKeydown);
    }
  }
);
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown));
</script>

<style scoped>
.pm-mask {
  position: fixed;
  inset: 0;
  z-index: 150;
  background: rgba(6, 10, 18, 0.92);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.pm-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  max-width: 100%;
}
.pm-imgwrap {
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid var(--line);
  background: var(--surface);
  width: min(78vw, calc(74dvh * 0.5625), 400px);
  aspect-ratio: 750 / 1334;
  display: grid;
  place-items: center;
  box-shadow: 0 20px 56px rgba(0, 0, 0, 0.55);
}
.pm-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  -webkit-touch-callout: default;
  user-select: none;
}
.pm-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--text-2);
}
.pm-spinner {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2px solid var(--line-strong);
  border-top-color: var(--accent);
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.pm-tip {
  margin: 0;
  font-size: 13px;
  color: var(--text-2);
}
.pm-actions {
  display: flex;
  gap: 10px;
}
.pm-btn {
  height: 42px;
  padding: 0 24px;
  font-size: 14px;
}
.pm-enter-active,
.pm-leave-active {
  transition: opacity 0.2s ease;
}
.pm-enter-from,
.pm-leave-to {
  opacity: 0;
}

/* ============ 导出节点（无 CSS filter / backdrop-filter） ============ */
.report-node {
  position: fixed;
  left: -10000px;
  top: 0;
  width: 750px;
  height: 1334px;
  overflow: hidden;
  background: #0b1220;
  z-index: -1;
  pointer-events: none;
  font-family: var(--font-sans);
}
.r-bg {
  position: absolute;
  inset: 0;
  width: 750px;
  height: 1334px;
  object-fit: cover;
}
.r-dim {
  position: absolute;
  inset: 0;
  background: rgba(8, 13, 24, 0.42);
}
.r-head {
  position: absolute;
  left: 50%;
  top: 48px;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 22px 8px 8px;
  border-radius: 999px;
  background: rgba(11, 18, 32, 0.88);
  border: 1px solid rgba(236, 228, 214, 0.2);
  white-space: nowrap;
}
.r-avatar {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: #ece4d6;
  color: #161c28;
  font-weight: 600;
  font-size: 20px;
  display: grid;
  place-items: center;
}
.r-owner {
  margin: 0;
  font-size: 18px;
  color: #ece4d6;
}
.r-sub {
  margin: 2px 0 0;
  font-size: 13px;
  color: #d6b47c;
}

.r-hero {
  position: absolute;
  left: 60px;
  right: 60px;
  top: 162px;
  text-align: center;
}
.r-hero-label {
  margin: 0;
  font-size: 21px;
  color: rgba(236, 228, 214, 0.78);
}
.r-hero-num {
  margin: 12px 0 0;
  font-family: var(--font-serif);
  font-size: 112px;
  line-height: 1;
  font-weight: 600;
  color: #f3ece0;
  font-variant-numeric: tabular-nums;
}
.r-hero-num span {
  font-size: 28px;
  margin-left: 10px;
  color: #d6b47c;
  font-weight: 500;
}
.r-hero-sub {
  margin: 14px 0 0;
  font-size: 17px;
  color: rgba(236, 228, 214, 0.68);
}

.r-grid {
  position: absolute;
  left: 48px;
  right: 48px;
  top: 446px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18px;
}
.r-stat {
  min-height: 158px;
  padding: 22px 24px;
  border-radius: 20px;
  background: rgba(12, 19, 34, 0.9);
  border: 1px solid rgba(236, 228, 214, 0.18);
}
.r-stat-label {
  margin: 0;
  font-size: 15px;
  color: rgba(236, 228, 214, 0.56);
}
.r-stat-value {
  margin: 12px 0 0;
  font-family: var(--font-serif);
  font-size: 36px;
  font-weight: 600;
  color: #f3ece0;
  line-height: 1.15;
  display: flex;
  align-items: center;
  gap: 8px;
}
.r-stat-orn img {
  width: 42px;
  height: 42px;
  object-fit: contain;
}
.r-unit {
  font-size: 18px;
  color: rgba(236, 228, 214, 0.62);
  margin-left: 4px;
}
.r-stat-note {
  margin: 8px 0 0;
  font-size: 14px;
  color: rgba(236, 228, 214, 0.56);
}

.r-quote {
  position: absolute;
  left: 48px;
  right: 48px;
  top: 800px;
  padding: 26px 30px 22px;
  border-radius: 20px;
  background: #efe2cb;
  color: #3a2a1d;
}
.r-quote-mark {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 44px;
  line-height: 0.6;
  color: rgba(58, 42, 29, 0.35);
}
.r-quote-text {
  margin: 6px 0 0;
  font-family: var(--font-serif);
  font-size: 22px;
  line-height: 1.6;
}
.r-quote-by {
  margin: 10px 0 0;
  text-align: right;
  font-size: 14px;
  color: rgba(58, 42, 29, 0.62);
}

.r-foot {
  position: absolute;
  left: 36px;
  right: 36px;
  bottom: 44px;
  padding: 22px;
  border-radius: 22px;
  background: rgba(12, 19, 34, 0.92);
  border: 1px solid rgba(236, 228, 214, 0.22);
  display: flex;
  align-items: center;
  gap: 20px;
}
.r-qr {
  width: 132px;
  height: 132px;
  border-radius: 14px;
  background: #fff;
  padding: 8px;
  flex: none;
}
.r-qr img {
  width: 116px;
  height: 116px;
  display: block;
}
.r-foot-main {
  margin: 0 0 8px;
  font-family: var(--font-serif);
  font-size: 25px;
  color: #f3ece0;
}
.r-foot-sub {
  margin: 0;
  font-size: 16px;
  color: rgba(236, 228, 214, 0.66);
  letter-spacing: 1.5px;
  font-variant-numeric: tabular-nums;
}
</style>
