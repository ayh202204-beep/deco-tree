<template>
  <teleport to="body">
    <transition name="fade">
      <div
        v-if="images && images.length"
        class="lb-mask"
        role="dialog"
        aria-modal="true"
        aria-label="查看原图"
        @click.self="close"
        @touchstart.passive="onTouchStart"
        @touchend.passive="onTouchEnd"
      >
        <div class="lb-top">
          <span class="lb-count">{{ cur + 1 }} / {{ images.length }}</span>
          <button type="button" class="lb-close" aria-label="关闭大图" @click="close">✕</button>
        </div>

        <button
          v-if="images.length > 1"
          type="button"
          class="lb-nav prev"
          :disabled="cur <= 0"
          aria-label="上一张"
          @click.stop="step(-1)"
        >
          ‹
        </button>

        <div class="lb-stage" @click.self="close">
          <img :key="images[cur]" :src="images[cur]" class="lb-img" alt="祝福配图原图，长按可保存" />
        </div>

        <button
          v-if="images.length > 1"
          type="button"
          class="lb-nav next"
          :disabled="cur >= images.length - 1"
          aria-label="下一张"
          @click.stop="step(1)"
        >
          ›
        </button>

        <p class="lb-tip">长按图片可保存 · 轻触空白处关闭</p>
      </div>
    </transition>
  </teleport>
</template>

<script setup>
import { onBeforeUnmount, ref, watch } from 'vue';

const props = defineProps({
  images: { type: Array, default: () => [] },
  startIndex: { type: Number, default: 0 },
});

const emit = defineEmits(['close']);
const cur = ref(0);

function close() {
  emit('close');
}

function step(delta) {
  const next = cur.value + delta;
  if (next >= 0 && next < props.images.length) cur.value = next;
}

function onKeydown(e) {
  if (e.key === 'Escape') {
    e.stopImmediatePropagation();
    close();
  } else if (e.key === 'ArrowLeft') step(-1);
  else if (e.key === 'ArrowRight') step(1);
}

let sx = 0;
let sy = 0;
function onTouchStart(e) {
  const t = e.touches?.[0];
  if (!t) return;
  sx = t.clientX;
  sy = t.clientY;
}
function onTouchEnd(e) {
  if (props.images.length <= 1) return;
  const t = e.changedTouches?.[0];
  if (!t) return;
  const dx = t.clientX - sx;
  const dy = t.clientY - sy;
  if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.3) {
    step(dx < 0 ? 1 : -1);
  }
}

watch(
  () => props.images,
  (list) => {
    if (list && list.length) {
      cur.value = Math.min(Math.max(0, props.startIndex || 0), list.length - 1);
      document.addEventListener('keydown', onKeydown, true);
    } else {
      document.removeEventListener('keydown', onKeydown, true);
    }
  },
  { immediate: true }
);

onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown, true));
</script>

<style scoped>
.lb-mask {
  position: fixed;
  inset: 0;
  z-index: 200;
  background: rgba(4, 7, 14, 0.95);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: calc(56px + env(safe-area-inset-top)) 16px calc(44px + env(safe-area-inset-bottom));
}
.lb-top {
  position: absolute;
  left: 16px;
  right: 16px;
  top: calc(14px + env(safe-area-inset-top));
  display: flex;
  align-items: center;
  justify-content: space-between;
  z-index: 2;
}
.lb-count {
  font-size: 13px;
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
}
.lb-close {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid var(--line-strong);
  color: var(--text);
  font-size: 14px;
}
.lb-stage {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.lb-img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 10px;
  -webkit-touch-callout: default;
  user-select: none;
}
.lb-nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 40px;
  height: 58px;
  border-radius: 12px;
  background: rgba(18, 26, 43, 0.8);
  border: 1px solid var(--line-strong);
  color: var(--text);
  font-size: 26px;
  z-index: 2;
}
.lb-nav.prev {
  left: 12px;
}
.lb-nav.next {
  right: 12px;
}
.lb-nav:disabled {
  opacity: 0.22;
}
.lb-tip {
  position: absolute;
  bottom: calc(14px + env(safe-area-inset-bottom));
  margin: 0;
  font-size: 12px;
  color: var(--text-3);
}
</style>
