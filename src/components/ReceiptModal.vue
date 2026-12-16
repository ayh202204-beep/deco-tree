<template>
  <teleport to="body">
    <transition name="rm">
      <div v-if="visible" class="rm-mask" role="dialog" aria-modal="true" aria-label="我的拆信回执" @click.self="close">
        <div class="rm-card">
          <p class="rm-eyebrow">{{ ownerName }} 的圣诞树</p>
          <h3 class="rm-title">TA 已拆开并回复了你</h3>

          <ul class="rm-list">
            <li v-for="r in receipts" :key="r.id" class="rm-item" :class="`paper-${r.paper || 'kraft'}`">
              <div class="rm-head">
                <span class="rm-orn"><img :src="getOrnament(r.ornamentType).art" alt="" /></span>
                <span class="rm-slot">挂件 #{{ r.slotIndex + 1 }}</span>
              </div>
              <p v-if="r.content" class="rm-mine">{{ r.content }}</p>
              <div v-if="r.images && r.images.length" class="rm-imgs">
                <img v-for="src in r.images" :key="src" :src="src" alt="" />
              </div>
              <div v-if="r.song" class="rm-song"><img class="rm-song-ico" src="/emoji/i_music.png" alt="" />{{ r.song.title }}<span v-if="r.song.artist"> · {{ r.song.artist }}</span></div>
              <audio v-if="r.voiceUrl" :src="r.voiceUrl" controls class="rm-audio"></audio>

              <div v-if="r.replied" class="rm-reply">
                <img v-if="reaction(r.reaction)" class="rm-emoji" :src="reaction(r.reaction).img" alt="" draggable="false" />
                <p v-if="r.reply" class="rm-reply-text">{{ r.reply }}</p>
                <p v-else class="rm-reply-text muted">TA 贴了一个 {{ reaction(r.reaction)?.label }} 的贴纸</p>
              </div>
              <p v-else class="rm-pending">还没有回应，再等等看～</p>
            </li>
          </ul>

          <button class="rm-btn" type="button" @click="close">回到圣诞树</button>
        </div>
      </div>
    </transition>
  </teleport>
</template>

<script setup>
import { onBeforeUnmount, watch } from 'vue';
import { getOrnament } from '../lib/ornaments.js';
import { getReaction } from '../lib/papers.js';

const props = defineProps({
  visible: { type: Boolean, default: false },
  // 回执列表（来自 /api/trees/:code/receipts）
  receipts: { type: Array, default: () => [] },
  ownerName: { type: String, default: '' },
});

const emit = defineEmits(['close']);

const reaction = (id) => getReaction(id);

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
  background: rgba(2, 8, 24, 0.78);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  backdrop-filter: blur(4px);
}
.rm-card {
  width: min(100%, 400px);
  max-height: 84dvh;
  display: flex;
  flex-direction: column;
  border-radius: 24px;
  background: linear-gradient(180deg, #1a3765 0%, #0d2148 100%);
  border: 1px solid rgba(255, 255, 255, 0.16);
  padding: 22px 18px 16px;
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.6);
}
.rm-eyebrow {
  margin: 0 0 4px;
  font-size: 12px;
  letter-spacing: 0.1em;
  color: var(--warm);
  text-align: center;
}
.rm-title {
  margin: 0 0 14px;
  font-family: var(--font-serif);
  font-size: 20px;
  color: var(--cream);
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
  flex: 1;
}
.rm-item {
  border-radius: 18px;
  padding: 14px 16px;
  background: var(--paper-bg);
  color: var(--paper-ink);
  font-family: var(--paper-font);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);
}
.rm-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  color: var(--paper-sub);
  font-family: var(--font-sans);
}
.rm-orn img {
  width: 24px;
  height: 24px;
}
.rm-slot {
  font-size: 11px;
  letter-spacing: 0.04em;
}
.rm-mine {
  margin: 0;
  font-size: 15px;
  line-height: 1.7;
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
  border: 2px solid #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
}
.rm-song {
  margin-top: 10px;
  font-size: 13px;
  color: var(--paper-sub);
}
.rm-audio {
  width: 100%;
  height: 36px;
  margin-top: 8px;
}
.rm-reply {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.55);
  border: 1px dashed var(--paper-line);
}
.rm-song-ico {
  width: 12px;
  height: 12px;
  object-fit: contain;
  vertical-align: -1px;
}
.rm-emoji {
  width: 28px;
  height: 28px;
  object-fit: contain;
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
  height: 44px;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.18);
  color: var(--cream);
  font-size: 14px;
  margin-top: 6px;
}
.rm-enter-active,
.rm-leave-active {
  transition: opacity 0.24s ease;
}
.rm-enter-from,
.rm-leave-to {
  opacity: 0;
}
</style>
