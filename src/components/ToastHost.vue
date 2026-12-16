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
  max-width: 76vw;
  padding: 12px 20px;
  border-radius: 18px;
  background: rgba(6, 16, 40, 0.88);
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.45);
  color: var(--cream);
  font-size: 14px;
  line-height: 1.5;
  text-align: center;
  display: flex;
  align-items: center;
  gap: 8px;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  pointer-events: none;
}
.toast-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--warm);
  box-shadow: 0 0 8px var(--warm);
  flex: none;
}
.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.22s ease, transform 0.22s ease;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, -42%) scale(0.94);
}
</style>
