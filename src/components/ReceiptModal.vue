<template>
  <teleport to="body">
    <transition name="rm">
      <div v-if="visible" class="rm-mask" role="dialog" aria-modal="true" aria-label="我的拆信回执" @click.self="close">
        <div class="rm-card">
          <p class="rm-eyebrow">{{ ownerName }} 的圣诞树</p>
          <h3 class="rm-title">{{ hasAnyReplied ? 'TA 已拆开并回复了你' : '我挂在这棵树上的祝福' }}</h3>

          <ul class="rm-list">
            <li v-for="r in receipts" :key="r.id" class="rm-item" :class="`paper-${r.paper || 'kraft'}`">
              <div class="rm-head">
                <span class="rm-orn"><img :src="getOrnament(r.ornamentType).art" alt="" /></span>
                <span class="rm-slot">挂件 #{{ r.slotIndex + 1 }}</span>
                <button
                  v-if="!unlocked"
                  type="button"
                  class="rm-withdraw"
                  :disabled="withdrawingId === r.id"
                  @click="askWithdraw(r)"
                >
                  {{ withdrawingId === r.id ? '撤回中…' : '撤回重挂' }}
                </button>
              </div>
              <p v-if="r.content" class="rm-mine">{{ r.content }}</p>
              <div v-if="r.images && r.images.length" class="rm-imgs">
                <img
                  v-for="(src, idx) in r.images"
                  :key="src"
                  :src="src"
                  alt="点击查看原图"
                  class="rm-thumb"
                  @click="openPreview(r.images, idx)"
                />
              </div>
              <div v-if="r.song" class="rm-song"><img class="rm-song-ico" src="/emoji/i_music.png" alt="" />{{ r.song.title }}<span v-if="r.song.artist"> · {{ r.song.artist }}</span></div>
              <audio v-if="r.voiceUrl" :src="r.voiceUrl" controls class="rm-audio"></audio>

              <div v-if="r.replied" class="rm-reply">
                <img v-if="reaction(r.reaction)" class="rm-emoji" :src="reaction(r.reaction).img" alt="" draggable="false" />
                <p v-if="r.reply" class="rm-reply-text">{{ r.reply }}</p>
                <p v-else class="rm-reply-text muted">TA 贴了一个 {{ reaction(r.reaction)?.label }} 的贴纸</p>
              </div>
              <p v-else class="rm-pending">
                {{ unlocked ? '平安夜已到，等待树主拆阅回应' : '已封存，平安夜 20:00 送达树主（仅你本机可回看）' }}
              </p>
            </li>
          </ul>

          <button class="rm-btn" type="button" @click="close">回到圣诞树</button>
        </div>
      </div>
    </transition>
  </teleport>

  <ImageLightbox :images="preview.images" :start-index="preview.index" @close="preview.images = []" />
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, watch } from 'vue';
import ImageLightbox from './ImageLightbox.vue';
import { getOrnament } from '../lib/ornaments.js';
import { getReaction } from '../lib/papers.js';

const props = defineProps({
  visible: { type: Boolean, default: false },
  // 回执列表（来自 /api/trees/:code/receipts）
  receipts: { type: Array, default: () => [] },
  ownerName: { type: String, default: '' },
  unlocked: { type: Boolean, default: false },
  withdrawingId: { type: Number, default: 0 },
});

const emit = defineEmits(['close', 'withdraw']);

function askWithdraw(r) {
  if (props.withdrawingId) return;
  const ok = window.confirm('撤回后这个挂件会从树上取下，文字会保留在草稿中方便你修改重挂。确定撤回吗？');
  if (ok) emit('withdraw', r);
}

const reaction = (id) => getReaction(id);
const hasAnyReplied = computed(() => props.receipts.some((r) => r.replied));
const preview = reactive({ images: [], index: 0 });

function openPreview(list, index) {
  preview.images = list || [];
  preview.index = index || 0;
}

function close() {
  emit('close');
}
function onKeydown(e) {
  if (e.key === 'Escape') close();
}
watch(
  () => props.visible,
  (open) => {
    if (open) document.addEventListener('keydown', onKeydown);
    else document.removeEventListener('keydown', onKeydown);
  }
);
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown));
</script>

<style scoped>
.rm-mask {
  position: fixed;
  inset: 0;
  z-index: 145;
  background: rgba(5, 9, 18, 0.78);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(20px + env(safe-area-inset-top)) 20px calc(20px + env(safe-area-inset-bottom));
}
.rm-card {
  width: min(100%, 400px);
  max-height: 84dvh;
  display: flex;
  flex-direction: column;
  border-radius: var(--radius-lg);
  background: var(--surface);
  border: 1px solid var(--line);
  padding: 22px 18px 18px;
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.52);
}
.rm-eyebrow {
  margin: 0 0 4px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-2);
  text-align: center;
}
.rm-title {
  margin: 0 0 16px;
  font-family: var(--font-serif);
  font-size: 20px;
  font-weight: 600;
  color: var(--text);
  text-align: center;
}
.rm-list {
  list-style: none;
  margin: 0;
  padding: 0 2px 8px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  flex: 1;
}
.rm-item {
  border-radius: var(--radius);
  padding: 14px 16px;
  background: var(--paper-bg);
  color: var(--paper-ink);
  font-family: var(--paper-font);
  border: 1px solid rgba(0, 0, 0, 0.08);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.16);
}
.rm-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  color: var(--paper-sub);
  font-family: var(--font-sans);
}
.rm-orn {
  display: inline-flex;
  align-items: center;
}
.rm-orn img {
  width: 24px;
  height: 24px;
  object-fit: contain;
}
.rm-slot {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  flex: 1;
}
.rm-withdraw {
  flex: none;
  font-size: 11px;
  padding: 4px 9px;
  border-radius: 8px;
  color: #8f2d24;
  background: rgba(184, 69, 58, 0.1);
  border: 1px solid rgba(184, 69, 58, 0.25);
}
.rm-withdraw:disabled {
  opacity: 0.45;
}
.rm-mine {
  margin: 0;
  font-size: 15px;
  line-height: 1.68;
  white-space: pre-wrap;
  word-break: break-word;
}
.rm-imgs {
  display: flex;
  gap: 6px;
  margin-top: 10px;
  flex-wrap: wrap;
}
.rm-imgs img {
  width: 72px;
  height: 72px;
  object-fit: cover;
  border-radius: 10px;
  border: 1.5px solid rgba(255, 255, 255, 0.85);
  cursor: zoom-in;
}
.rm-song {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 10px;
  font-size: 13px;
  color: var(--paper-sub);
  font-family: var(--font-sans);
}
.rm-song-ico {
  width: 13px;
  height: 13px;
  object-fit: contain;
  flex: none;
}
.rm-audio {
  width: 100%;
  height: 36px;
  margin-top: 8px;
}
.rm-reply {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.56);
  border: 1px solid var(--paper-line);
}
.rm-emoji {
  width: 26px;
  height: 26px;
  object-fit: contain;
  display: block;
}
.rm-reply-text {
  margin: 4px 0 0;
  font-size: 14px;
  line-height: 1.6;
}
.rm-reply-text.muted {
  color: var(--paper-sub);
}
.rm-pending {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--paper-sub);
  font-family: var(--font-sans);
}
.rm-btn {
  flex: none;
  width: 100%;
  height: 46px;
  border-radius: var(--radius);
  background: transparent;
  border: 1px solid var(--line-strong);
  color: var(--text);
  font-size: 15px;
  font-weight: 500;
  margin-top: 10px;
  transition: transform 0.15s ease, opacity 0.15s ease;
}
.rm-btn:active {
  transform: scale(0.985);
  opacity: 0.85;
}
.rm-enter-active,
.rm-leave-active {
  transition: opacity 0.2s ease;
}
.rm-enter-from,
.rm-leave-to {
  opacity: 0;
}
</style>
