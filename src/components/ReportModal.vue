<template>
  <teleport to="body">
    <transition name="pm">
      <div v-if="visible" class="pm-mask" role="dialog" aria-modal="true" aria-label="我的圣诞拆信报告" @click.self="close">
        <div class="pm-card">
          <div class="pm-imgwrap">
            <img v-if="imgUrl" :src="imgUrl" class="pm-img" alt="圣诞拆信报告，长按保存" />
            <div v-else class="pm-loading">
              <span class="pm-spinner"></span>
              <span>{{ error ? error : '正在统计这一年的心意…' }}</span>
            </div>
          </div>
          <p v-if="imgUrl" class="pm-tip">长按图片保存，发到朋友圈晒晒你的人缘</p>
          <button class="pm-btn" type="button" @click="close">{{ imgUrl ? '返回圣诞树' : '关闭' }}</button>
        </div>
      </div>
    </transition>
  </teleport>

  <!-- 导出节点：固定屏幕外，750x1334，等待 html2canvas 抓帧 -->
  <div ref="nodeRef" class="report-node" aria-hidden="true">
    <img class="r-bg" src="/art/bg.svg" alt="" />

    <div class="r-head">
      <span class="r-avatar">{{ (tree.ownerName || '圣').slice(0, 1) }}</span>
      <div>
        <p class="r-owner">{{ tree.ownerName }} 的圣诞树</p>
        <p class="r-sub">{{ year }} 圣诞拆信报告</p>
      </div>
    </div>

    <div class="r-hero">
      <p class="r-hero-label">今年冬天，你收到了</p>
      <p class="r-hero-num">{{ stats.total }}<span>份祝福</span></p>
      <p class="r-hero-sub">
        其中 {{ stats.anonCount }} 份匿名悄悄话 · 共 {{ stats.words }} 字 · {{ stats.songs }} 首歌 · {{ stats.voices }} 段语音
      </p>
    </div>

    <div class="r-grid">
      <div class="r-stat">
        <p class="r-stat-label">最早来的人</p>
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
          <img :src="stats.popularArt" alt="" />{{ stats.popular }}
        </p>
      </div>
      <div class="r-stat">
        <p class="r-stat-label">彩灯点亮</p>
        <p class="r-stat-value">{{ stats.total }}<span class="r-unit">/ {{ slotCount }}</span></p>
      </div>
    </div>

    <div v-if="stats.excerpt" class="r-quote">
      <p class="r-quote-mark">“</p>
      <p class="r-quote-text">{{ stats.excerpt }}</p>
      <p class="r-quote-by">—— {{ stats.longestBy }}</p>
    </div>

    <div class="r-foot">
      <div class="r-qr"><img v-if="qrUrl" :src="qrUrl" alt="" /></div>
      <div class="r-foot-text">
        <p class="r-foot-main">谢谢你把心意挂在树上</p>
        <p class="r-foot-sub">圣诞树留言箱 · 树号 {{ tree.treeCode }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import QRCode from 'qrcode';
import { getOrnament } from '../lib/ornaments.js';

const props = defineProps({
  visible: { type: Boolean, default: false },
  tree: { type: Object, default: () => ({}) },
  messages: { type: Array, default: () => [] },
});

const emit = defineEmits(['close']);

const nodeRef = ref(null);
const imgUrl = ref('');
const qrUrl = ref('');
const error = ref('');
let generating = false;

const year = new Date().getFullYear();
const slotCount = 15;

// 拆信报告的全部统计都在前端完成：树主此时已拿到完整正文
const stats = computed(() => {
  const list = props.messages || [];
  const total = list.length;
  const anonCount = list.filter((m) => m.anonymous).length;
  const words = list.reduce((sum, m) => sum + [...(m.content || '')].length, 0);
  const songs = list.filter((m) => m.song).length;
  const voices = list.filter((m) => m.voiceUrl).length;

  let earliest = '—';
  if (list.length) {
    const first = [...list].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))[0];
    earliest = first.anonymous ? '一位匿名朋友' : first.senderName;
  }

  let longestBy = '—';
  let longestLen = 0;
  let excerpt = '';
  for (const m of list) {
    const len = [...(m.content || '')].length;
    if (len > longestLen) {
      longestLen = len;
      longestBy = m.anonymous ? '一位匿名朋友' : m.senderName;
      excerpt = [...(m.content || '')].slice(0, 48).join('') + (len > 48 ? '…' : '');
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

  return { total, anonCount, words, songs, voices, earliest, longestBy, longestLen, excerpt, popular, popularArt };
});

function close() {
  emit('close');
}
function onKeydown(e) {
  if (e.key === 'Escape') close();
}

function waitImage(img) {
  return new Promise((resolve) => {
    if (!img) return resolve();
    if (img.complete && img.naturalWidth) return resolve();
    const done = () => resolve();
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
    setTimeout(done, 4000);
  });
}

async function generate() {
  if (generating) return;
  generating = true;
  error.value = '';
  imgUrl.value = '';
  try {
    const url = `${window.location.origin}/t/${props.tree.treeCode}`;
    qrUrl.value = await QRCode.toDataURL(url, {
      width: 300,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0b1b3f', light: '#ffffff' },
    });
    await nextTick();
    const node = nodeRef.value;
    await Promise.all(Array.from(node.querySelectorAll('img')).map(waitImage));
    if (document.fonts?.ready) {
      try {
        await document.fonts.ready;
      } catch {
        /* 忽略 */
      }
    }
    const { default: html2canvas } = await import('html2canvas');
    const canvas = await html2canvas(node, {
      width: 750,
      height: 1334,
      scale: 1.5,
      backgroundColor: '#061230',
      useCORS: true,
      logging: false,
      imageTimeout: 6000,
    });
    imgUrl.value = canvas.toDataURL('image/jpeg', 0.92);
  } catch (err) {
    console.error('[report] generate failed', err);
    error.value = '报告生成失败，请重试';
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
  background: rgba(2, 8, 24, 0.9);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
  backdrop-filter: blur(6px);
}
.pm-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  max-width: 100%;
}
.pm-imgwrap {
  border-radius: 18px;
  overflow: hidden;
  background: #0a1b3d;
  width: min(78vw, calc(74dvh * 0.5625), 420px);
  aspect-ratio: 750 / 1334;
  display: grid;
  place-items: center;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6);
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
  color: var(--cream-dim);
}
.pm-spinner {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2px solid rgba(255, 207, 122, 0.25);
  border-top-color: var(--warm);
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
  color: var(--warm);
}
.pm-btn {
  height: 42px;
  padding: 0 30px;
  border-radius: 21px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.18);
  color: var(--cream);
  font-size: 14px;
}
.pm-enter-active,
.pm-leave-active {
  transition: opacity 0.25s ease;
}
.pm-enter-from,
.pm-leave-to {
  opacity: 0;
}

/* ============ 导出节点 ============ */
.report-node {
  position: fixed;
  left: -10000px;
  top: 0;
  width: 750px;
  height: 1334px;
  overflow: hidden;
  background: #061230;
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
  filter: brightness(0.7);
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
  background: rgba(6, 18, 44, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.18);
  white-space: nowrap;
}
.r-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: linear-gradient(135deg, #ffe1a1, #f59a3a);
  color: #3a1d08;
  font-weight: 700;
  font-size: 22px;
  display: grid;
  place-items: center;
}
.r-owner {
  margin: 0;
  font-size: 18px;
  color: #fff4dc;
}
.r-sub {
  margin: 2px 0 0;
  font-size: 13px;
  color: var(--warm);
  letter-spacing: 0.12em;
}

.r-hero {
  position: absolute;
  left: 60px;
  right: 60px;
  top: 160px;
  text-align: center;
}
.r-hero-label {
  margin: 0;
  font-size: 22px;
  color: rgba(255, 244, 220, 0.85);
}
.r-hero-num {
  margin: 10px 0 0;
  font-family: var(--font-serif);
  font-size: 120px;
  line-height: 1;
  font-weight: 700;
  color: #ffe08a;
  text-shadow: 0 0 40px rgba(255, 207, 122, 0.6);
}
.r-hero-num span {
  font-size: 30px;
  margin-left: 10px;
  color: #fff4dc;
  letter-spacing: 4px;
}
.r-hero-sub {
  margin: 14px 0 0;
  font-size: 17px;
  color: rgba(255, 244, 220, 0.72);
}

.r-grid {
  position: absolute;
  left: 48px;
  right: 48px;
  top: 450px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
}
.r-stat {
  min-height: 160px;
  padding: 22px 24px;
  border-radius: 26px;
  background: rgba(10, 26, 58, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.22);
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.3);
}
.r-stat-label {
  margin: 0;
  font-size: 15px;
  color: rgba(255, 244, 220, 0.6);
  letter-spacing: 0.08em;
}
.r-stat-value {
  margin: 12px 0 0;
  font-family: var(--font-serif);
  font-size: 40px;
  font-weight: 700;
  color: #fff4dc;
  line-height: 1.1;
  display: flex;
  align-items: center;
  gap: 8px;
}
.r-stat-orn img {
  width: 44px;
  height: 44px;
  object-fit: contain;
}
.r-unit {
  font-size: 18px;
  color: rgba(255, 244, 220, 0.7);
  margin-left: 4px;
}
.r-stat-note {
  margin: 8px 0 0;
  font-size: 14px;
  color: rgba(255, 244, 220, 0.65);
}

.r-quote {
  position: absolute;
  left: 48px;
  right: 48px;
  top: 800px;
  padding: 26px 30px 22px;
  border-radius: 26px;
  background: linear-gradient(180deg, #f3e2c4 0%, #e6cfa8 100%);
  color: #4a3220;
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.3);
}
.r-quote-mark {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 48px;
  line-height: 0.6;
  color: rgba(74, 50, 32, 0.4);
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
  color: rgba(74, 50, 32, 0.65);
}

.r-foot {
  position: absolute;
  left: 36px;
  right: 36px;
  bottom: 44px;
  padding: 22px;
  border-radius: 30px;
  background: rgba(10, 26, 58, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.26);
  display: flex;
  align-items: center;
  gap: 20px;
}
.r-qr {
  width: 132px;
  height: 132px;
  border-radius: 18px;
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
  font-size: 26px;
  color: #fff4dc;
}
.r-foot-sub {
  margin: 0;
  font-size: 16px;
  color: rgba(255, 244, 220, 0.72);
  letter-spacing: 2px;
}
</style>
