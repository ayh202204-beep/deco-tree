// 极轻量 WebAudio 八音盒版 Jingle Bells，无音频文件依赖。
// 微信策略：必须由用户手势触发（WeixinJSBridgeReady 或首次点击屏幕）。

let ctx = null;
let master = null;
let playing = false;
let ducked = false;
let activeMediaSet = new Set();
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
  if (!playing || ducked || !ctx) return;
  const [freq, beats] = MELODY[idx % MELODY.length];
  idx += 1;
  playNote(freq, beats);
  timer = setTimeout(scheduleNext, beats * BEAT * 1000);
}

/*
 * iOS 微信兜底：AudioContext 必须在用户手势的同步调用栈里 resume，并且最好真的发出一点声音。
 * 首次 touchstart / touchend / click 时创建并 resume，再播一帧静音 buffer，之后解绑。
 * 切后台再回来 iOS 会把 context 挂起，可见时自动再 resume 一次。
 */
let unlockInstalled = false;

function primeSilent(c) {
  try {
    const buf = c.createBuffer(1, 1, 22050);
    const src = c.createBufferSource();
    src.buffer = buf;
    src.connect(c.destination);
    src.start(0);
  } catch {
    /* 忽略 */
  }
}

export function installAudioUnlock() {
  if (unlockInstalled || typeof document === 'undefined') return;
  unlockInstalled = true;
  const events = ['touchstart', 'touchend', 'click'];
  const unlock = () => {
    const c = ensureCtx();
    if (!c) return;
    primeSilent(c);
    const p = c.state === 'suspended' ? c.resume() : Promise.resolve();
    p.then(() => {
      if (c.state === 'running') events.forEach((e) => document.removeEventListener(e, unlock, true));
    }).catch(() => {});
  };
  events.forEach((e) => document.addEventListener(e, unlock, { capture: true, passive: true }));

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (ctx && playing && !ducked && ctx.state !== 'running') ctx.resume().catch(() => {});
  });

  // 播放朋友语音祝福时自动避让暂停八音盒 BGM，播完自动恢复
  const syncMediaDuck = () => {
    for (const el of [...activeMediaSet]) {
      if (!el.isConnected || el.paused || el.ended) activeMediaSet.delete(el);
    }
    if (activeMediaSet.size > 0) duckMusic('media');
    else unduckMusic('media');
  };
  document.addEventListener(
    'play',
    (e) => {
      if (e.target instanceof HTMLMediaElement) {
        // 播放新一条语音时自动暂停其他正在播放的语音，避免多条语音同时叠音
        for (const other of [...activeMediaSet]) {
          if (other !== e.target && !other.paused) {
            try {
              other.pause();
            } catch {
              /* 忽略 */
            }
          }
        }
        activeMediaSet.add(e.target);
        syncMediaDuck();
      }
    },
    true
  );
  for (const ev of ['pause', 'ended', 'emptied']) {
    document.addEventListener(
      ev,
      (e) => {
        if (e.target instanceof HTMLMediaElement) {
          activeMediaSet.delete(e.target);
          syncMediaDuck();
        }
      },
      true
    );
  }
}

const duckReasons = new Set();

/** 录音或播放语音时临时静音挂起 BGM，结束后按原状态恢复 */
export function duckMusic(reason = 'default') {
  duckReasons.add(reason);
  if (!ducked && playing) {
    ducked = true;
    clearTimeout(timer);
  }
}

export function unduckMusic(reason = 'default') {
  duckReasons.delete(reason);
  if (duckReasons.size === 0 && ducked) {
    ducked = false;
    if (playing && ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      clearTimeout(timer);
      scheduleNext();
    }
  }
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
  ducked = false;
  duckReasons.clear();
  clearTimeout(timer);
}

export function toggleMusic() {
  if (playing) {
    stopMusic();
    return false;
  }
  return startMusic();
}

/** 拆开信封火漆时的轻柔双音泛音（静音关闭时不响） */
export function playUnsealChime() {
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem('deco_music') === 'off') return;
    const c = ensureCtx();
    if (!c) return;
    if (c.state === 'suspended') c.resume().catch(() => {});
    const notes = [
      [523.25, 0, 0.28],
      [659.25, 0.09, 0.34],
      [783.99, 0.18, 0.48],
    ];
    const t0 = c.currentTime;
    for (const [freq, delay, dur] of notes) {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t0 + delay);
      g.gain.exponentialRampToValueAtTime(0.08, t0 + delay + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + dur);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t0 + delay);
      osc.stop(t0 + delay + dur + 0.04);
    }
  } catch {
    /* 忽略音频异常 */
  }
}
