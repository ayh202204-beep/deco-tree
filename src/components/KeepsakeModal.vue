<template>
  <teleport to="body">
    <transition name="fade">
      <div v-if="visible" class="ks-mask" role="dialog" aria-modal="true" aria-label="平安夜来信纪念长图" @click.self="close">
        <div class="ks-panel">
          <div v-if="pageCount > 1" class="ks-vols">
            <button
              v-for="p in pageCount"
              :key="p"
              type="button"
              class="ks-vol"
              :class="{ active: vol === p - 1 }"
              :disabled="busy"
              @click="vol = p - 1"
            >
              第 {{ p }} 卷 ({{ (p - 1) * PER_VOL + 1 }}-{{ Math.min(p * PER_VOL, sorted.length) }})
            </button>
          </div>

          <div class="ks-preview">
            <img v-if="imgUrl" :src="imgUrl" class="ks-img" alt="平安夜来信纪念长图，长按保存" />
            <div v-else class="ks-loading">
              <span class="ks-spinner"></span>
              <span>{{ error || '正在装帧来信纪念长图…' }}</span>
            </div>
          </div>

          <label class="ks-toggle">
            <span class="ks-toggle-text">隐藏所有朋友署名与树号（适合发朋友圈）</span>
            <input v-model="hideNames" type="checkbox" class="ks-checkbox" :disabled="busy" />
            <span class="ks-switch"></span>
          </label>

          <p v-if="imgUrl" class="ks-tip">上下滑动可预览全图 · 微信内长按图片保存到相册</p>
          <div class="ks-actions">
            <button v-if="imgUrl && !isWeChat" class="btn btn-primary ks-btn" type="button" @click="saveFile">
              下载纪念长图
            </button>
            <button class="btn btn-secondary ks-btn" type="button" @click="close">返回拆信</button>
          </div>
        </div>
      </div>
    </transition>
  </teleport>

  <!-- 离屏排版节点：750px 宽，按当前卷信件自适应高度 -->
  <div v-if="visible && sliceList.length" ref="nodeRef" class="ks-export-node" aria-hidden="true">
    <header class="ks-head">
      <div class="ks-head-top">
        <span class="ks-avatar">{{ (tree.ownerName || '圣').slice(0, 1) }}</span>
        <div>
          <p class="ks-owner">{{ tree.ownerName }} 的圣诞树</p>
          <p class="ks-sub">
            {{ year }} 平安夜来信纪念册 · 共 {{ sorted.length }} 封<template v-if="pageCount > 1">（第 {{ vol + 1 }}/{{ pageCount }} 卷）</template>
          </p>
        </div>
      </div>
      <p v-if="tree.prompt" class="ks-prompt">“{{ tree.prompt }}”</p>
    </header>

    <div class="ks-cards">
      <article
        v-for="(m, idx) in sliceList"
        :key="m.id"
        class="ks-card"
        :class="`paper-${m.paper || 'kraft'}`"
      >
        <div class="ks-card-head">
          <span class="ks-orn">
            <img :src="getOrnament(m.ornamentType).art" width="38" height="38" alt="" />
          </span>
          <div class="ks-meta">
            <p class="ks-sender">{{ senderLabel(m, vol * PER_VOL + idx + 1) }}</p>
            <p class="ks-time">{{ formatDateTime(m.createdAt) }}</p>
          </div>
          <span class="ks-no">#{{ String(vol * PER_VOL + idx + 1).padStart(2, '0') }}</span>
        </div>

        <div v-if="m.content" class="ks-body">{{ m.content }}</div>

        <div v-if="m.images && m.images.length" class="ks-imgs" :data-n="m.images.length">
          <img v-for="src in m.images" :key="src" :src="src" width="188" height="188" alt="" />
        </div>

        <div v-if="m.song" class="ks-song">
          <div class="ks-disc"><span></span></div>
          <div class="ks-song-info">
            <p class="ks-song-title">{{ m.song.title }}<span v-if="m.song.artist"> · {{ m.song.artist }}</span></p>
            <p v-if="m.song.lyric" class="ks-song-lyric">“{{ m.song.lyric }}”</p>
          </div>
        </div>

        <p v-if="m.voiceUrl" class="ks-voice-tag">附有一段亲口录制的语音祝福</p>

        <div v-if="m.repliedAt && (m.reaction || m.reply)" class="ks-reply">
          <span class="ks-reply-label">我的回信：</span>
          <img
            v-if="reactionOf(m.reaction)"
            :src="reactionOf(m.reaction).img"
            width="24"
            height="24"
            class="ks-rx-img"
            alt=""
          />
          <span v-if="m.reply">{{ m.reply }}</span>
          <span v-else-if="reactionOf(m.reaction)">{{ reactionOf(m.reaction).label }}</span>
        </div>
      </article>
    </div>

    <footer class="ks-foot">
      <span>圣诞树留言箱 · {{ year }} 冬夜珍藏</span>
      <span v-if="!hideNames && tree.treeCode">树号 {{ tree.treeCode }}</span>
    </footer>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { getOrnament } from '../lib/ornaments.js';
import { getReaction } from '../lib/papers.js';
import { formatDateTime } from '../lib/time.js';
import { captureNode, downloadDataUrl, waitNodeReady } from '../lib/capture.js';

const PER_VOL = 20;

const props = defineProps({
  visible: { type: Boolean, default: false },
  tree: { type: Object, default: () => ({}) },
  messages: { type: Array, default: () => [] },
});

const emit = defineEmits(['close']);

const nodeRef = ref(null);
const imgUrl = ref('');
const error = ref('');
const hideNames = ref(false);
const vol = ref(0);
const busy = ref(false);
const year = new Date().getFullYear();
const isWeChat = typeof navigator !== 'undefined' && /MicroMessenger/i.test(navigator.userAgent || '');

const sorted = computed(() => [...(props.messages || [])].sort((a, b) => a.slotIndex - b.slotIndex));
const pageCount = computed(() => Math.max(1, Math.ceil(sorted.value.length / PER_VOL)));
const sliceList = computed(() => sorted.value.slice(vol.value * PER_VOL, (vol.value + 1) * PER_VOL));
const reactionOf = (id) => getReaction(id);

function senderLabel(m, indexNo) {
  if (hideNames.value) return `第 ${indexNo} 位朋友`;
  if (m.anonymous) return '一位匿名朋友';
  return m.senderName || '朋友';
}

function close() {
  emit('close');
}

function onKeydown(e) {
  if (e.key === 'Escape') {
    e.stopImmediatePropagation();
    close();
  }
}

function saveFile() {
  const suffix = pageCount.value > 1 ? `-vol${vol.value + 1}` : '';
  downloadDataUrl(imgUrl.value, `deco-keepsake-${props.tree?.treeCode || year}${suffix}.jpg`);
}

async function renderScroll() {
  if (!props.visible || !sliceList.value.length || busy.value) return;
  busy.value = true;
  error.value = '';
  imgUrl.value = '';
  try {
    await nextTick();
    const node = nodeRef.value;
    if (!node) return;
    await waitNodeReady(node);
    const height = Math.max(680, Math.ceil(node.offsetHeight));
    imgUrl.value = await captureNode(node, {
      width: 750,
      height,
      background: '#0b1220',
      type: 'image/jpeg',
      quality: 0.9,
    });
  } catch (err) {
    console.error('[keepsake] generate failed', err);
    error.value = '长图生成失败，请关闭重试';
  } finally {
    busy.value = false;
  }
}

watch(
  () => props.visible,
  (open) => {
    if (open) {
      vol.value = 0;
      hideNames.value = false;
      document.addEventListener('keydown', onKeydown, true);
      renderScroll();
    } else {
      document.removeEventListener('keydown', onKeydown, true);
    }
  }
);

watch([hideNames, vol], () => {
  if (props.visible) renderScroll();
});

onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown, true));
</script>

<style scoped>
.ks-mask {
  position: fixed;
  inset: 0;
  z-index: 165;
  background: rgba(5, 9, 18, 0.93);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.ks-panel {
  width: min(100%, 390px);
  max-height: 92dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}
.ks-vols {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: center;
}
.ks-vol {
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  color: var(--text-2);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.ks-vol.active {
  background: var(--accent-soft);
  border-color: var(--accent);
  color: var(--accent);
}
.ks-preview {
  width: 100%;
  max-height: 62dvh;
  min-height: 240px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  border-radius: 16px;
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: 0 20px 56px rgba(0, 0, 0, 0.55);
  display: grid;
  place-items: center;
}
.ks-img {
  width: 100%;
  height: auto;
  display: block;
  -webkit-touch-callout: default;
  user-select: none;
}
.ks-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 54px 16px;
  font-size: 13px;
  color: var(--text-2);
}
.ks-spinner {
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

.ks-toggle {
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
.ks-toggle-text {
  font-size: 13px;
  color: var(--text);
}
.ks-checkbox {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}
.ks-switch {
  position: relative;
  width: 42px;
  height: 24px;
  border-radius: 12px;
  background: var(--surface-2);
  border: 1px solid var(--line-strong);
  transition: background-color 0.18s ease, border-color 0.18s ease;
  flex: none;
}
.ks-switch::after {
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
.ks-checkbox:checked + .ks-switch {
  background: var(--accent-soft);
  border-color: var(--accent);
}
.ks-checkbox:checked + .ks-switch::after {
  transform: translateX(18px);
  background: var(--accent);
}

.ks-tip {
  margin: 0;
  font-size: 12px;
  color: var(--text-2);
}
.ks-actions {
  display: flex;
  gap: 10px;
}
.ks-btn {
  height: 40px;
  padding: 0 22px;
  font-size: 14px;
}

/* ============ 离屏长图排版（750px 宽） ============ */
.ks-export-node {
  position: fixed;
  left: -10000px;
  top: 0;
  width: 750px;
  padding: 54px 46px 46px;
  background: #0b1220;
  z-index: -1;
  pointer-events: none;
  font-family: var(--font-sans);
}
.ks-head {
  padding: 0 4px 32px;
  border-bottom: 1px solid rgba(236, 228, 214, 0.16);
  margin-bottom: 32px;
}
.ks-head-top {
  display: flex;
  align-items: center;
  gap: 18px;
}
.ks-avatar {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: #ece4d6;
  color: #161c28;
  font-weight: 600;
  font-size: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.ks-owner {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 32px;
  font-weight: 600;
  color: #f3ece0;
}
.ks-sub {
  margin: 6px 0 0;
  font-size: 19px;
  color: #d6b47c;
  font-variant-numeric: tabular-nums;
}
.ks-prompt {
  margin: 20px 0 0;
  padding: 16px 20px;
  border-radius: 14px;
  background: rgba(236, 228, 214, 0.06);
  border: 1px solid rgba(236, 228, 214, 0.14);
  font-family: var(--font-serif);
  font-size: 22px;
  line-height: 1.5;
  color: rgba(243, 236, 224, 0.9);
}

.ks-cards {
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.ks-card {
  border-radius: 22px;
  padding: 32px 34px 28px;
  background: var(--paper-bg);
  color: var(--paper-ink);
  font-family: var(--paper-font);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.3);
}
.ks-card-head {
  display: flex;
  align-items: center;
  gap: 14px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--paper-line);
}
.ks-orn {
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.ks-orn img {
  width: 38px;
  height: 38px;
  object-fit: contain;
}
.ks-meta {
  flex: 1;
  min-width: 0;
}
.ks-sender {
  margin: 0;
  font-size: 23px;
  font-weight: 600;
  color: var(--paper-ink);
}
.ks-time {
  margin: 4px 0 0;
  font-size: 16px;
  color: var(--paper-sub);
  font-family: var(--font-sans);
}
.ks-no {
  font-family: var(--font-sans);
  font-size: 17px;
  color: var(--paper-sub);
  font-variant-numeric: tabular-nums;
}
.ks-body {
  margin-top: 20px;
  font-size: 23px;
  line-height: 1.78;
  color: var(--paper-ink);
  white-space: pre-wrap;
  word-break: break-word;
}
.ks-imgs {
  margin-top: 20px;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
.ks-imgs[data-n='1'] {
  grid-template-columns: 240px;
}
.ks-imgs[data-n='2'] {
  grid-template-columns: repeat(2, 1fr);
}
.ks-imgs img {
  width: 100%;
  height: 180px;
  object-fit: cover;
  border-radius: 12px;
  border: 3px solid #ffffff;
}
.ks-song {
  margin-top: 20px;
  padding: 16px 18px;
  border-radius: 14px;
  background: #171b24;
  color: #f3ece0;
  display: flex;
  align-items: center;
  gap: 16px;
  font-family: var(--font-sans);
}
.ks-disc {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: repeating-radial-gradient(circle at 50% 50%, #111 0 2.5px, #222 2.5px 5px);
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.ks-disc span {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #d6b47c;
}
.ks-song-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}
.ks-song-title span {
  font-weight: 400;
  color: rgba(243, 236, 224, 0.65);
}
.ks-song-lyric {
  margin: 6px 0 0;
  font-size: 18px;
  line-height: 1.5;
  color: rgba(243, 236, 224, 0.85);
}
.ks-voice-tag {
  margin: 18px 0 0;
  font-size: 18px;
  color: var(--paper-sub);
  font-family: var(--font-sans);
}
.ks-reply {
  margin-top: 20px;
  padding-top: 14px;
  border-top: 1px dashed var(--paper-line);
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-family: var(--font-sans);
  font-size: 19px;
  color: var(--paper-ink);
}
.ks-reply-label {
  color: var(--paper-sub);
}
.ks-rx-img {
  width: 24px;
  height: 24px;
  object-fit: contain;
}
.ks-foot {
  margin-top: 32px;
  padding: 20px 6px 0;
  border-top: 1px solid rgba(236, 228, 214, 0.14);
  display: flex;
  justify-content: space-between;
  font-size: 18px;
  color: rgba(236, 228, 214, 0.48);
  font-variant-numeric: tabular-nums;
}
</style>
