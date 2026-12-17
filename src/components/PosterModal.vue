<template>
  <teleport to="body">
    <transition name="pm">
      <div v-if="visible" class="pm-mask" role="dialog" aria-modal="true" aria-label="分享海报" @click.self="close">
        <div class="pm-card">
          <div class="pm-imgwrap">
            <img v-if="imgUrl" :src="imgUrl" class="pm-img" alt="分享海报，长按保存" />
            <div v-else class="pm-loading">
              <span class="pm-spinner"></span>
              <span>{{ error ? error : '正在生成海报…' }}</span>
            </div>
          </div>
          <p v-if="imgUrl" class="pm-tip">微信内长按图片保存，或直接下载高清图</p>
          <div class="pm-actions">
            <button v-if="imgUrl && !isWeChat" class="btn btn-primary pm-btn" type="button" @click="saveFile">
              下载海报
            </button>
            <button class="btn btn-secondary pm-btn" type="button" @click="close">{{ imgUrl ? '返回圣诞树' : '关闭' }}</button>
          </div>
        </div>
      </div>
    </transition>
  </teleport>

  <!-- 导出节点：固定离屏 750x1334，高不透明底色 + 栅格化 SVG，兼容 iOS WebKit html2canvas -->
  <div ref="nodeRef" class="poster-node" aria-hidden="true">
    <img class="p-bg" :src="bgSrc" width="750" height="1334" alt="" />
    <img class="p-tree" src="/tree.webp" width="505" height="720" alt="" />
    <img v-if="topperSrc" class="p-topper" :src="topperSrc" width="131" height="131" alt="" />

    <div
      v-for="m in placed"
      :key="m.id"
      class="p-orn"
      :style="{ left: m.x + '%', top: m.y + '%' }"
    >
      <img :src="getOrnament(m.ornamentType).art" width="38" height="38" alt="" />
    </div>

    <div class="p-owner">
      <span class="p-avatar">{{ (tree.ownerName || '圣').slice(0, 1) }}</span>
      <span class="p-owner-name">{{ tree.ownerName }} 的圣诞树</span>
    </div>

    <div class="p-title" :class="{ 'has-prompt': Boolean(tree.prompt) }">
      <p v-if="tree.prompt">{{ tree.prompt }}</p>
      <template v-else>
        <p>来给我的圣诞树</p>
        <p>挂个祝福吧</p>
      </template>
    </div>
    <div class="p-lock">
      {{ messages.length ? `平安夜 20:00 拆开 · 已挂 ${messages.length} 份祝福` : '平安夜 20:00 一起拆开' }}
    </div>

    <div class="p-card">
      <div class="p-qr">
        <img v-if="qrUrl" :src="qrUrl" width="132" height="132" alt="" />
      </div>
      <div class="p-card-text">
        <p class="p-main">长按识别，给 TA 挂个祝福</p>
        <p class="p-sub">圣诞树留言箱 · 留言先保密，到点才能拆开</p>
        <p class="p-code">树号 {{ tree.treeCode }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { SLOTS } from '../lib/slots.js';
import { getOrnament, getTopper } from '../lib/ornaments.js';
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
const topperSrc = ref('');
const error = ref('');
let generating = false;
const isWeChat = typeof navigator !== 'undefined' && /MicroMessenger/i.test(navigator.userAgent || '');

function saveFile() {
  downloadDataUrl(imgUrl.value, `deco-tree-${props.tree?.treeCode || 'poster'}.jpg`);
}

const topper = computed(() => (props.tree?.topperType ? getTopper(props.tree.topperType) : null));
const theme = computed(() => getTheme(props.tree?.theme));

// 海报展示第 1 页的 15 个挂件，总数在顶部胶囊体现
const placed = computed(() => {
  const bySlot = new Map();
  for (const m of props.messages) {
    if (m.slotIndex >= 0 && m.slotIndex < SLOTS.length) bySlot.set(m.slotIndex, m);
  }
  return SLOTS.filter((s) => bySlot.has(s.index)).map((s) => ({ ...bySlot.get(s.index), x: s.px, y: s.py }));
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
    const [qr, bgPng, topPng] = await Promise.all([
      QRCode.toDataURL(url, {
        width: 360,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#111827', light: '#ffffff' },
      }),
      rasterizeSvg(theme.value.bg, 750, 1334),
      topper.value?.art ? rasterizeSvg(topper.value.art, 262, 262) : Promise.resolve(''),
    ]);
    qrUrl.value = qr;
    bgSrc.value = bgPng;
    topperSrc.value = topPng;
    await nextTick();
    imgUrl.value = await captureNode(nodeRef.value, {
      width: 750,
      height: 1334,
      background: '#0b1220',
      type: 'image/jpeg',
      quality: 0.92,
    });
  } catch (err) {
    console.error('[poster] generate failed', err);
    error.value = '海报生成失败，请关闭重试';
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
  box-shadow: 0 20px 56px rgba(0, 0, 0, 0.55);
  background: var(--surface);
  width: min(78vw, calc(74dvh * 0.5625), 400px);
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

/* ============ 导出节点（750x1334，无 backdrop-filter，iOS WebKit 安全） ============ */
.poster-node {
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
  background: rgba(15, 23, 38, 0.56);
  border: 1.5px solid rgba(236, 228, 214, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
}
.p-orn img {
  width: 38px;
  height: 38px;
  object-fit: contain;
}
.p-owner {
  position: absolute;
  left: 50%;
  top: 38px;
  transform: translateX(-50%);
  height: 50px;
  padding: 0 20px 0 7px;
  border-radius: 25px;
  background: rgba(11, 18, 32, 0.86);
  border: 1px solid rgba(236, 228, 214, 0.22);
  display: flex;
  align-items: center;
  gap: 10px;
  white-space: nowrap;
}
.p-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #ece4d6;
  color: #161c28;
  font-weight: 600;
  font-size: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.p-owner-name {
  font-size: 19px;
  color: #ece4d6;
}
.p-title {
  position: absolute;
  left: 120px;
  top: 118px;
  width: 510px;
  text-align: center;
  font-family: var(--font-serif);
  font-weight: 600;
  font-size: 44px;
  line-height: 58px;
  color: #f3ece0;
  text-shadow: 0 1px 4px rgba(5, 10, 22, 0.9), 0 4px 18px rgba(5, 10, 22, 0.72);
  letter-spacing: 1px;
}
.p-title.has-prompt {
  font-size: 34px;
  line-height: 48px;
}
.p-title p {
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.p-lock {
  position: absolute;
  left: 50%;
  top: 252px;
  transform: translateX(-50%);
  height: 38px;
  line-height: 38px;
  padding: 0 20px;
  border-radius: 19px;
  background: rgba(11, 18, 32, 0.84);
  border: 1px solid rgba(236, 228, 214, 0.2);
  color: #d6b47c;
  font-size: 17px;
  white-space: nowrap;
}
.p-card {
  position: absolute;
  left: 36px;
  right: 36px;
  bottom: 40px;
  padding: 22px;
  border-radius: 22px;
  background: rgba(12, 19, 34, 0.92);
  border: 1px solid rgba(236, 228, 214, 0.22);
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  gap: 22px;
}
.p-qr {
  width: 148px;
  height: 148px;
  border-radius: 14px;
  background: #ffffff;
  padding: 8px;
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
  font-size: 27px;
  font-weight: 600;
  color: #f3ece0;
  white-space: nowrap;
}
.p-sub {
  margin: 0 0 10px;
  font-size: 18px;
  line-height: 1.45;
  color: rgba(236, 228, 214, 0.68);
}
.p-code {
  margin: 0;
  font-size: 19px;
  font-weight: 600;
  color: #d6b47c;
  letter-spacing: 2px;
  font-variant-numeric: tabular-nums;
}
</style>
