<template>
  <teleport to="body">
    <transition name="fade">
      <div v-if="visible" class="ce-mask" role="dialog" aria-modal="true" aria-label="保存单张贺卡" @click.self="close">
        <div class="ce-panel">
          <div class="ce-preview">
            <img v-if="imgUrl" :src="imgUrl" class="ce-img" alt="单张贺卡，长按保存" />
            <div v-else class="ce-loading">
              <span class="ce-spinner"></span>
              <span>{{ error || '正在排版贺卡…' }}</span>
            </div>
          </div>

          <label class="ce-toggle">
            <span class="ce-toggle-text">隐藏署名与树号（适合发朋友圈）</span>
            <input v-model="hideSender" type="checkbox" class="ce-checkbox" :disabled="busy" />
            <span class="ce-switch"></span>
          </label>

          <p v-if="imgUrl" class="ce-tip">微信内长按上方贺卡即可保存图片</p>
          <div class="ce-actions">
            <button v-if="imgUrl && !isWeChat" class="btn btn-primary ce-close" type="button" @click="saveFile">
              下载贺卡
            </button>
            <button class="btn btn-secondary ce-close" type="button" @click="close">返回拆信</button>
          </div>
        </div>
      </div>
    </transition>
  </teleport>

  <!-- 离屏导出节点：750px 宽，按内容自适应高度 -->
  <div v-if="message" ref="nodeRef" class="card-export-node" aria-hidden="true">
    <div class="ce-sheet" :class="`paper-${message.paper || 'kraft'}`">
      <div class="ce-head">
        <span class="ce-orn">
          <img :src="ornamentArt" width="46" height="46" alt="" />
        </span>
        <div class="ce-head-meta">
          <p class="ce-to">致 {{ ownerName || '你' }}</p>
          <p class="ce-date">{{ dateLabel || '平安夜拆信留念' }}</p>
        </div>
      </div>

      <div v-if="message.content" class="ce-body">{{ message.content }}</div>

      <div v-if="message.images && message.images.length" class="ce-imgs" :data-n="message.images.length">
        <img
          v-for="src in message.images"
          :key="src"
          :src="src"
          width="196"
          height="196"
          alt=""
        />
      </div>

      <div v-if="message.song" class="ce-song">
        <div class="ce-disc"><span></span></div>
        <div class="ce-song-info">
          <p class="ce-song-title">{{ message.song.title }}</p>
          <p v-if="message.song.artist" class="ce-song-artist">{{ message.song.artist }}</p>
          <p v-if="message.song.lyric" class="ce-song-lyric">“{{ message.song.lyric }}”</p>
        </div>
      </div>

      <div v-if="!message.content && !(message.images && message.images.length) && !message.song && message.voiceUrl" class="ce-voice-note">
        （附有一段语音祝福）
      </div>

      <div class="ce-sign">
        <p class="ce-from">— {{ displaySender }}</p>
      </div>
    </div>

    <div class="ce-brand">
      <span>圣诞树留言箱 · {{ year }} 冬夜留念</span>
      <span v-if="!hideSender && treeCode">树号 {{ treeCode }}</span>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { getOrnament } from '../lib/ornaments.js';
import { formatDateTime } from '../lib/time.js';
import { captureNode, downloadDataUrl, waitNodeReady } from '../lib/capture.js';

const props = defineProps({
  visible: { type: Boolean, default: false },
  message: { type: Object, default: null },
  ownerName: { type: String, default: '' },
  treeCode: { type: String, default: '' },
});

const emit = defineEmits(['close']);

const nodeRef = ref(null);
const imgUrl = ref('');
const error = ref('');
const hideSender = ref(false);
const busy = ref(false);
const year = new Date().getFullYear();
const isWeChat = typeof navigator !== 'undefined' && /MicroMessenger/i.test(navigator.userAgent || '');

function saveFile() {
  downloadDataUrl(imgUrl.value, `deco-card-${props.message?.id || year}.jpg`);
}

const ornamentArt = computed(() => getOrnament(props.message?.ornamentType).art);
const dateLabel = computed(() => formatDateTime(props.message?.createdAt));
const displaySender = computed(() => {
  if (hideSender.value) return '一位朋友';
  if (!props.message || props.message.anonymous) return '一位匿名朋友';
  return props.message.senderName || '一位朋友';
});

function close() {
  emit('close');
}

function onKeydown(e) {
  if (e.key === 'Escape') close();
}

async function renderCard() {
  if (!props.visible || !props.message || busy.value) return;
  busy.value = true;
  error.value = '';
  imgUrl.value = '';
  try {
    await nextTick();
    const node = nodeRef.value;
    if (!node) return;
    await waitNodeReady(node);
    const height = Math.max(560, Math.ceil(node.offsetHeight));
    imgUrl.value = await captureNode(node, {
      width: 750,
      height,
      background: '#0b1220',
      type: 'image/jpeg',
      quality: 0.92,
    });
  } catch (err) {
    console.error('[card-export] failed', err);
    error.value = '生成失败，请关闭重试';
  } finally {
    busy.value = false;
  }
}

watch(
  () => props.visible,
  (open) => {
    if (open) {
      hideSender.value = false;
      document.addEventListener('keydown', onKeydown);
      renderCard();
    } else {
      document.removeEventListener('keydown', onKeydown);
    }
  }
);

watch(hideSender, () => {
  if (props.visible) renderCard();
});

onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown));
</script>

<style scoped>
.ce-mask {
  position: fixed;
  inset: 0;
  z-index: 160;
  background: rgba(6, 10, 18, 0.92);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.ce-panel {
  width: min(100%, 380px);
  max-height: 92dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.ce-preview {
  width: 100%;
  max-height: 66dvh;
  border-radius: 16px;
  overflow-y: auto;
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: 0 20px 56px rgba(0, 0, 0, 0.55);
  display: grid;
  place-items: center;
  min-height: 240px;
}
.ce-img {
  width: 100%;
  height: auto;
  display: block;
  -webkit-touch-callout: default;
  user-select: none;
}
.ce-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 48px 16px;
  font-size: 13px;
  color: var(--text-2);
}
.ce-spinner {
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

.ce-toggle {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border-radius: 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  cursor: pointer;
}
.ce-toggle-text {
  font-size: 13px;
  color: var(--text);
}
.ce-checkbox {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}
.ce-switch {
  position: relative;
  width: 42px;
  height: 24px;
  border-radius: 12px;
  background: var(--surface-2);
  border: 1px solid var(--line-strong);
  transition: background-color 0.18s ease, border-color 0.18s ease;
  flex: none;
}
.ce-switch::after {
  content: '';
  position: absolute;
  left: 2px;
  top: 2px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--text-2);
  transition: transform 0.18s ease, background-color 0.18s ease;
}
.ce-checkbox:checked + .ce-switch {
  background: var(--accent-soft);
  border-color: var(--accent);
}
.ce-checkbox:checked + .ce-switch::after {
  transform: translateX(18px);
  background: var(--accent);
}

.ce-tip {
  margin: 0;
  font-size: 12px;
  color: var(--text-2);
}
.ce-actions {
  display: flex;
  gap: 10px;
}
.ce-close {
  height: 40px;
  padding: 0 22px;
  font-size: 14px;
}

/* ============ 离屏导出排版（750px 宽） ============ */
.card-export-node {
  position: fixed;
  left: -10000px;
  top: 0;
  width: 750px;
  padding: 52px 48px 44px;
  background: #0b1220;
  z-index: -1;
  pointer-events: none;
  font-family: var(--font-sans);
}
.ce-sheet {
  border-radius: 24px;
  padding: 44px 44px 38px;
  background: var(--paper-bg);
  color: var(--paper-ink);
  font-family: var(--paper-font);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.38);
}
.ce-head {
  display: flex;
  align-items: center;
  gap: 18px;
  padding-bottom: 24px;
  border-bottom: 1px solid var(--paper-line);
}
.ce-orn {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.ce-orn img {
  width: 46px;
  height: 46px;
  object-fit: contain;
}
.ce-to {
  margin: 0;
  font-size: 26px;
  font-weight: 600;
  color: var(--paper-ink);
}
.ce-date {
  margin: 6px 0 0;
  font-size: 18px;
  color: var(--paper-sub);
  font-family: var(--font-sans);
}
.ce-body {
  margin-top: 28px;
  font-size: 26px;
  line-height: 1.8;
  color: var(--paper-ink);
  white-space: pre-wrap;
  word-break: break-word;
}
.ce-imgs {
  margin-top: 26px;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
}
.ce-imgs[data-n='1'] {
  grid-template-columns: 280px;
}
.ce-imgs[data-n='2'] {
  grid-template-columns: repeat(2, 1fr);
}
.ce-imgs img {
  width: 100%;
  height: 196px;
  object-fit: cover;
  border-radius: 14px;
  border: 4px solid #ffffff;
}
.ce-song {
  margin-top: 26px;
  padding: 20px 22px;
  border-radius: 18px;
  background: #171b24;
  color: #f3ece0;
  display: flex;
  align-items: center;
  gap: 20px;
  font-family: var(--font-sans);
}
.ce-disc {
  width: 76px;
  height: 76px;
  border-radius: 50%;
  background: repeating-radial-gradient(circle at 50% 50%, #111 0 3px, #222 3px 6px);
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.ce-disc span {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: #d6b47c;
}
.ce-song-title {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
}
.ce-song-artist {
  margin: 4px 0 0;
  font-size: 18px;
  color: rgba(243, 236, 224, 0.65);
}
.ce-song-lyric {
  margin: 10px 0 0;
  font-size: 20px;
  line-height: 1.5;
  color: rgba(243, 236, 224, 0.85);
}
.ce-voice-note {
  margin-top: 26px;
  font-size: 22px;
  color: var(--paper-sub);
}
.ce-sign {
  margin-top: 34px;
  padding-top: 20px;
  border-top: 1px solid var(--paper-line);
  text-align: right;
}
.ce-from {
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  color: var(--paper-ink);
}
.ce-brand {
  margin-top: 24px;
  padding: 0 6px;
  display: flex;
  justify-content: space-between;
  font-size: 18px;
  color: rgba(236, 228, 214, 0.48);
  font-variant-numeric: tabular-nums;
}
</style>
