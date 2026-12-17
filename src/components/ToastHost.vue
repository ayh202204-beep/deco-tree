<template>
  <transition name="toast">
    <div v-if="toastState.show" class="toast" role="status" aria-live="polite">
      <span class="toast-dot"></span>
      {{ toastState.text }}
    </div>
  </transition>
</template>

<script setup>
import { toastState } from '../lib/toast.js';
</script>

<style scoped>
.toast {
  position: fixed;
  left: 50%;
  top: 46%;
  transform: translate(-50%, -50%);
  z-index: 200;
  max-width: min(82vw, 360px);
  padding: 11px 18px;
  border-radius: var(--radius);
  background: rgba(18, 26, 43, 0.94);
  border: 1px solid var(--line-strong);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
  color: var(--text);
  font-size: 14px;
  line-height: 1.5;
  text-align: center;
  display: flex;
  align-items: center;
  gap: 8px;
  pointer-events: none;
}
.toast-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--accent);
  flex: none;
}
.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, -44%) scale(0.96);
}
</style>
