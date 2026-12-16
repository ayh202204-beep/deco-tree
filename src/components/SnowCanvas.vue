<template>
  <canvas ref="canvasRef" class="snow-canvas" aria-hidden="true"></canvas>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';

// 轻量飘雪：单 canvas、粒子 <= 70、DPR 封顶 2，隐藏时暂停，尊重"减少动态效果"
const canvasRef = ref(null);
let ctx = null;
let raf = 0;
let running = false;
let w = 0;
let h = 0;
let dpr = 1;
let flakes = [];
let last = 0;

function resize() {
  const canvas = canvasRef.value;
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  w = rect.width;
  h = rect.height;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const count = Math.round(Math.min(70, Math.max(28, (w * h) / 5200)));
  flakes = Array.from({ length: count }, () => spawn(true));
}

function spawn(initial) {
  const r = Math.random();
  return {
    x: Math.random() * w,
    y: initial ? Math.random() * h : -10,
    r: 0.8 + r * r * 2.6,
    vy: 12 + Math.random() * 26,
    vx: -6 + Math.random() * 12,
    phase: Math.random() * Math.PI * 2,
    swing: 6 + Math.random() * 14,
    alpha: 0.35 + Math.random() * 0.5,
  };
}

function tick(now) {
  if (!running) return;
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  ctx.clearRect(0, 0, w, h);
  for (let i = 0; i < flakes.length; i += 1) {
    const f = flakes[i];
    f.y += f.vy * dt;
    f.phase += dt * 1.2;
    f.x += (f.vx + Math.sin(f.phase) * f.swing) * dt;
    if (f.y > h + 8) {
      flakes[i] = spawn(false);
      continue;
    }
    if (f.x < -10) f.x = w + 10;
    if (f.x > w + 10) f.x = -10;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${f.alpha})`;
    ctx.fill();
  }
  raf = requestAnimationFrame(tick);
}

function start() {
  if (running) return;
  running = true;
  last = performance.now();
  raf = requestAnimationFrame(tick);
}

function stop() {
  running = false;
  cancelAnimationFrame(raf);
}

let ro = null;
const onVisibility = () => {
  if (document.hidden) stop();
  else start();
};

onMounted(() => {
  resize();
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  start();
  ro = new ResizeObserver(() => resize());
  ro.observe(canvasRef.value);
  document.addEventListener('visibilitychange', onVisibility);
});

onBeforeUnmount(() => {
  stop();
  ro?.disconnect();
  document.removeEventListener('visibilitychange', onVisibility);
});
</script>

<style scoped>
.snow-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 2;
}
</style>
