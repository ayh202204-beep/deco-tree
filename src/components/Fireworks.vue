<template>
  <canvas ref="canvasRef" class="fireworks" aria-hidden="true"></canvas>
</template>

<script setup>
// 到点 5 秒烟花：Canvas 粒子，时间到自动停止并通知父组件卸载
import { onBeforeUnmount, onMounted, ref } from 'vue';

const emit = defineEmits(['done']);
const canvasRef = ref(null);
let ctx = null;
let raf = 0;
let width = 0;
let height = 0;
let dpr = 1;
let particles = [];
let startTime = 0;
let lastLaunch = 0;
const DURATION = 5000;
const COLORS = ['#ffd36a', '#ff8a5b', '#8be0ff', '#ff9ad5', '#c9a0ff', '#7dffb8', '#fff4dc'];

onMounted(() => {
  const canvas = canvasRef.value;
  if (!canvas) return;
  ctx = canvas.getContext('2d');
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  width = rect.width;
  height = rect.height;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.scale(dpr, dpr);
  startTime = performance.now();
  loop(startTime);
});

onBeforeUnmount(() => cancelAnimationFrame(raf));

function launch(now) {
  const x = width * (0.2 + Math.random() * 0.6);
  const y = height * (0.12 + Math.random() * 0.25);
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];
  const count = 54 + Math.floor(Math.random() * 30);
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.1;
    const speed = 1.6 + Math.random() * 2.6;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      decay: 0.012 + Math.random() * 0.012,
      color,
      size: 1.4 + Math.random() * 1.6,
    });
  }
  lastLaunch = now;
}

function loop(now) {
  const elapsed = now - startTime;
  if (elapsed > DURATION) {
    ctx.clearRect(0, 0, width, height);
    emit('done');
    return;
  }
  // 前 3.2 秒密集发射，之后余烬淡出
  if (elapsed < 3200 && now - lastLaunch > 180 + Math.random() * 160) launch(now);

  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'lighter';

  for (const p of particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.03;
    p.vx *= 0.985;
    p.vy *= 0.985;
    p.life -= p.decay;
    if (p.life <= 0) continue;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  particles = particles.filter((p) => p.life > 0);
  raf = requestAnimationFrame(loop);
}
</script>

<style scoped>
.fireworks {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 25;
  pointer-events: none;
}
</style>
