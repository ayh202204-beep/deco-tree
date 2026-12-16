<template>
  <teleport to="body">
    <transition name="pm">
      <div v-if="visible" class="pm-mask" role="dialog" aria-modal="true" aria-label="分享海报" @click.self="close">
        <div class="pm-card">
          <div class="pm-imgwrap">
            <img v-if="imgUrl" :src="imgUrl" class="pm-img" alt="分享海报，长按保存" />
            <div v-else class="pm-loading">
              <span class="pm-spinner"></span>
              <span>{{ error ? error : '正在冲洗海报…' }}</span>
            </div>
          </div>
          <p v-if="imgUrl" class="pm-tip">长按图片保存，或直接发给朋友 / 朋友圈</p>
          <button class="pm-btn" type="button" @click="close">{{ imgUrl ? '返回圣诞树' : '关闭' }}</button>
        </div>
      </div>
    </transition>
  </teleport>

  <!-- 导出节点：固定屏幕外，750x1334 逻辑像素，等待 html2canvas 抓帧 -->
  <div ref="nodeRef" class="poster-node" aria-hidden="true">
    <img class="p-bg" src="/art/bg.svg" alt="" />
    <img class="p-tree" src="/tree.webp" alt="" />
    <img v-if="topper" class="p-topper" :src="topper.art" alt="" />

    <div
      v-for="m in placed"
      :key="m.id"
      class="p-orn"
      :style="{ left: m.x + '%', top: m.y + '%' }"
    >
      <img :src="getOrnament(m.ornamentType).art" alt="" />
    </div>

    <div class="p-owner">
      <span class="p-avatar">{{ (tree.ownerName || '圣').slice(0, 1) }}</span>
      <span class="p-owner-name">{{ tree.ownerName }} 的圣诞树</span>
    </div>

    <div class="p-title">
      <p>来给我的圣诞树</p>
      <p>挂个祝福吧</p>
    </div>
    <div class="p-lock">✦ 平安夜 20:00 一起拆开</div>

    <div class="p-card">
      <div class="p-qr">
        <img v-if="qrUrl" :src="qrUrl" alt="" />
      </div>
      <div class="p-card-text">
        <p class="p-main">长按识别，给TA挂个祝福</p>
        <p class="p-sub">圣诞树留言箱 · 留言先保密，到点才能拆开</p>
        <p class="p-code">树号：{{ tree.treeCode }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import QRCode from 'qrcode';
import { SLOTS } from '../lib/slots.js';
import { getOrnament, getTopper } from '../lib/ornaments.js';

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

const topper = computed(() => (props.tree?.topperType ? getTopper(props.tree.topperType) : null));

const placed = computed(() => {
  const bySlot = new Map(props.messages.map((m) => [m.slotIndex, m]));
  return SLOTS.filter((s) => bySlot.has(s.index)).map((s) => ({ ...bySlot.get(s.index), x: s.px, y: s.py }));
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

async function waitNodeReady() {
  const node = nodeRef.value;
  if (!node) return;
  const imgs = Array.from(node.querySelectorAll('img'));
  await Promise.all(imgs.map(waitImage));
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      /* 忽略 */
    }
  }
}

async function generate() {
  if (generating) return;
  generating = true;
  error.value = '';
  imgUrl.value = '';
  try {
    const url = `${window.location.origin}/t/${props.tree.treeCode}`;
    qrUrl.value = await QRCode.toDataURL(url, {
      width: 360,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0b1b3f', light: '#ffffff' },
    });
    await nextTick();
    await waitNodeReady();

    const { default: html2canvas } = await import('html2canvas');
    const canvas = await html2canvas(nodeRef.value, {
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
    console.error('[poster] generate failed', err);
    error.value = '海报生成失败，请重试';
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
  -webkit-backdrop-filter: blur(6px);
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
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6);
  background: #0a1b3d;
  width: min(78vw, calc(74dvh * 0.5625), 420px);
  aspect-ratio: 750 / 1334;
  display: grid;
  place-items: center;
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
  margin: 2px 0 0;
  font-size: 13px;
  color: var(--warm);
  letter-spacing: 0.02em;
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

/* ============ 导出节点（固定 750x1334，离屏渲染） ============ */
.poster-node {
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
.p-bg {
  position: absolute;
  left: 0;
  top: 0;
  width: 750px;
  height: 1334px;
  object-fit: cover;
}
.p-tree {
  position: absolute;
  left: 122.5px;
  top: 420px;
  width: 505px;
  height: 720px;
}
.p-topper {
  position: absolute;
  left: 310px;
  top: 398px;
  width: 131px;
  height: 131px;
  object-fit: contain;
}
.p-orn {
  position: absolute;
  width: 54px;
  height: 54px;
  margin-left: -27px;
  margin-top: -27px;
  border-radius: 50%;
  background: rgba(255, 244, 220, 0.16);
  border: 2px solid rgba(255, 225, 170, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 0 16px rgba(255, 207, 122, 0.35);
}
.p-orn img {
  width: 38px;
  height: 38px;
  object-fit: contain;
}
.p-owner {
  position: absolute;
  left: 50%;
  top: 34px;
  transform: translateX(-50%);
  height: 52px;
  padding: 0 22px 0 8px;
  border-radius: 26px;
  background: rgba(6, 18, 44, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.18);
  display: flex;
  align-items: center;
  gap: 10px;
  white-space: nowrap;
}
.p-avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: linear-gradient(135deg, #ffe1a1, #f59a3a);
  color: #3a1d08;
  font-weight: 700;
  font-size: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.p-owner-name {
  font-size: 20px;
  color: #fff4dc;
}
.p-title {
  position: absolute;
  left: 0;
  top: 116px;
  width: 750px;
  text-align: center;
  font-family: var(--font-serif);
  font-weight: 700;
  font-size: 46px;
  line-height: 60px;
  color: #fff4dc;
  text-shadow: 0 0 26px rgba(255, 207, 122, 0.55), 0 2px 4px rgba(3, 12, 32, 0.6);
  letter-spacing: 2px;
}
.p-title p {
  margin: 0;
}
.p-lock {
  position: absolute;
  left: 50%;
  top: 250px;
  transform: translateX(-50%);
  height: 40px;
  line-height: 40px;
  padding: 0 22px;
  border-radius: 20px;
  background: rgba(6, 18, 44, 0.58);
  border: 1px solid rgba(255, 255, 255, 0.18);
  color: #ffe6b8;
  font-size: 17px;
  white-space: nowrap;
}
.p-card {
  position: absolute;
  left: 36px;
  right: 36px;
  bottom: 40px;
  padding: 22px;
  border-radius: 30px;
  background: rgba(10, 26, 58, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.26);
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.35);
  display: flex;
  align-items: center;
  gap: 22px;
}
.p-qr {
  width: 150px;
  height: 150px;
  border-radius: 18px;
  background: #ffffff;
  padding: 9px;
  flex: none;
}
.p-qr img {
  width: 132px;
  height: 132px;
  display: block;
}
.p-card-text {
  flex: 1;
  min-width: 0;
}
.p-main {
  margin: 0 0 8px;
  font-size: 29px;
  font-weight: 700;
  color: #fff4dc;
  letter-spacing: 1px;
  white-space: nowrap;
}
.p-sub {
  margin: 0 0 10px;
  font-size: 18px;
  line-height: 1.45;
  color: rgba(255, 244, 220, 0.78);
}
.p-code {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: #ffcf7a;
  letter-spacing: 3px;
}
</style>
