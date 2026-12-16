// 极轻量 WebAudio 八音盒版 Jingle Bells，无音频文件依赖。
// 微信策略：必须由用户手势触发（WeixinJSBridgeReady 或首次点击屏幕）。

let ctx = null;
let master = null;
let playing = false;
let timer = 0;
let idx = 0;

// [频率Hz, 拍数]
const MELODY = [
  [659.25, 1], [659.25, 1], [659.25, 2],
  [659.25, 1], [659.25, 1], [659.25, 2],
  [659.25, 1], [783.99, 1], [523.25, 1.5], [587.33, 0.5], [659.25, 4],
  [698.46, 1], [698.46, 1], [698.46, 2],
  [698.46, 1], [659.25, 1], [659.25, 2],
  [659.25, 1], [587.33, 1], [587.33, 1], [659.25, 1], [587.33, 2], [783.99, 2],
];

const BEAT = 0.42; // 秒/拍

function ensureCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.12;
  master.connect(ctx.destination);
  return ctx;
}

function playNote(freq, beats) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const dur = beats * BEAT;
  const osc = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  osc2.type = 'sine';
  osc2.frequency.value = freq * 2;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(1, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.12, dur * 0.96));
  const gain2 = ctx.createGain();
  gain2.gain.value = 0.18;
  osc.connect(gain);
  osc2.connect(gain2).connect(gain);
  gain.connect(master);
  osc.start(t);
  osc2.start(t);
  osc.stop(t + dur + 0.05);
  osc2.stop(t + dur + 0.05);
}

function scheduleNext() {
  if (!playing || !ctx) return;
  const [freq, beats] = MELODY[idx % MELODY.length];
  idx += 1;
  playNote(freq, beats);
  timer = setTimeout(scheduleNext, beats * BEAT * 1000);
}

export function isMusicPlaying() {
  return playing;
}

export function startMusic() {
  const c = ensureCtx();
  if (!c) return false;
  if (c.state === 'suspended') c.resume().catch(() => {});
  if (playing) return true;
  playing = true;
  idx = 0;
  scheduleNext();
  return true;
}

export function stopMusic() {
  playing = false;
  clearTimeout(timer);
}

export function toggleMusic() {
  if (playing) {
    stopMusic();
    return false;
  }
  return startMusic();
}
