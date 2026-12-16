<template>
  <teleport to="body">
    <transition name="sheet-fade">
      <div v-if="modelValue" class="sheet-mask" @click.self="requestClose">
        <div class="sheet" :style="sheetStyle" role="dialog" aria-modal="true">
          <div class="sheet-handle"></div>
          <header class="sheet-head">
            <div>
              <p class="sheet-eyebrow">第 {{ slotNo }} 个空位</p>
              <h2 class="sheet-title">挂个祝福上去</h2>
            </div>
            <button class="close-btn" aria-label="关闭" @click="requestClose">✕</button>
          </header>

          <div class="sheet-body">
            <div v-if="prompt" class="prompt-box">
              <span class="prompt-tag">TA 想问</span>
              <p class="prompt-text">{{ prompt }}</p>
            </div>

            <section class="field">
              <label class="field-label">挑一个挂件</label>
              <div class="orn-tabs">
                <button
                  v-for="g in ORNAMENT_GROUPS"
                  :key="g.id"
                  type="button"
                  class="orn-tab"
                  :class="{ active: ornGroup === g.id }"
                  @click="ornGroup = g.id"
                >
                  {{ g.name }}
                </button>
              </div>
              <div class="orn-row">
                <button
                  v-for="o in groupOrnaments"
                  :key="o.id"
                  type="button"
                  class="orn-pick"
                  :class="{ active: ornamentType === o.id }"
                  @click="ornamentType = o.id"
                >
                  <span class="orn-pick-img"><img :src="o.art" :alt="o.name" /></span>
                  <span class="orn-pick-name">{{ o.name }}</span>
                </button>
              </div>
            </section>

            <section class="field">
              <span class="field-label">信纸皮肤 · 拆开时的样子</span>
              <div class="paper-row">
                <button
                  v-for="p in PAPERS"
                  :key="p.id"
                  type="button"
                  class="paper-pick"
                  :class="{ active: paper === p.id }"
                  @click="paper = p.id"
                >
                  <span class="paper-swatch" :class="`paper-${p.id}`">Aa</span>
                  <span class="paper-name">{{ p.name }}</span>
                </button>
              </div>
            </section>

            <section class="field">
              <div class="field-row">
                <span class="field-label">你的署名</span>
                <div class="seg" role="group" aria-label="署名方式">
                  <button
                    type="button"
                    class="seg-btn"
                    :class="{ active: !anonymous }"
                    @click="anonymous = false"
                  >
                    署名
                  </button>
                  <button
                    type="button"
                    class="seg-btn"
                    :class="{ active: anonymous }"
                    @click="anonymous = true"
                  >
                    匿名
                  </button>
                </div>
              </div>
              <input
                v-if="!anonymous"
                id="sender-name"
                v-model="senderName"
                class="text-input"
                type="text"
                :maxlength="12"
                placeholder="例：阿橘"
                enterkeyhint="next"
                autocomplete="off"
              />
              <p v-else class="anon-note">已匿名：树上只显示「匿名」，树主也看不到你的昵称</p>
            </section>

            <section class="field">
              <div class="field-row">
                <label class="field-label" for="blessing">想对 TA 说的话</label>
                <span class="counter" :class="{ near: contentLength > maxLength - 100 }">
                  {{ contentLength }}/{{ maxLength }}
                </span>
              </div>
              <textarea
                id="blessing"
                ref="textareaRef"
                v-model="content"
                class="text-area"
                rows="5"
                :maxlength="maxLength"
                placeholder="写一句只有拆开时才看到的悄悄话…（最多 2000 字）"
              ></textarea>
              <div class="quick-row">
                <button
                  v-for="w in QUICK_WORDS"
                  :key="w"
                  type="button"
                  class="quick-chip"
                  @click="appendPhrase(w)"
                >
                  {{ w }}
                </button>
              </div>
            </section>

            <section class="field">
              <div class="field-row">
                <label class="field-label">配图（选填）</label>
                <span class="counter">{{ images.length }}/{{ MAX_IMAGES }} · 单张 ≤5MB</span>
              </div>
              <div class="img-row">
                <div v-for="(img, i) in images" :key="img.preview" class="img-thumb">
                  <img :src="img.preview" alt="" />
                  <button class="img-del" type="button" aria-label="移除图片" @click="removeImage(i)">✕</button>
                </div>
                <button
                  v-if="images.length < MAX_IMAGES"
                  type="button"
                  class="img-add"
                  @click="fileInputRef?.click()"
                >
                  <span class="img-add-plus">+</span>
                  <span>添加图片</span>
                </button>
                <input
                  ref="fileInputRef"
                  class="file-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  @change="onPickFiles"
                />
              </div>
              <p v-if="imgError" class="img-error">{{ imgError }}</p>
            </section>

            <section class="field">
              <button type="button" class="extra-toggle" :class="{ open: songOpen }" @click="songOpen = !songOpen">
                <img class="extra-ico" src="/emoji/i_music.png" alt="" />
                <span class="extra-text">送 TA 一首歌</span>
                <span class="extra-hint">{{ songTitle ? songTitle : '选填' }}</span>
                <span class="extra-arrow">{{ songOpen ? '−' : '+' }}</span>
              </button>
              <div v-if="songOpen" class="extra-panel">
                <input v-model="songTitle" class="text-input extra-input" type="text" maxlength="60" placeholder="歌名，例：晴天" />
                <input v-model="songArtist" class="text-input extra-input" type="text" maxlength="40" placeholder="歌手（选填）" />
                <textarea
                  v-model="songLyric"
                  class="text-input extra-input extra-lyric"
                  rows="2"
                  maxlength="200"
                  placeholder="最想送给 TA 的一句歌词（选填）"
                ></textarea>
              </div>
            </section>

            <section v-if="voiceSupported" class="field">
              <button type="button" class="extra-toggle" :class="{ open: voiceOpen }" @click="toggleVoice">
                <img class="extra-ico" src="/emoji/i_mic.png" alt="" />
                <span class="extra-text">录一段语音</span>
                <span class="extra-hint">{{ voiceHint }}</span>
                <span class="extra-arrow">{{ voiceOpen ? '−' : '+' }}</span>
              </button>
              <div v-if="voiceOpen" class="extra-panel voice-panel">
                <template v-if="voice.state === 'done'">
                  <audio :src="voice.url" controls class="voice-player"></audio>
                  <button type="button" class="voice-redo" @click="clearVoice">重新录制</button>
                </template>
                <template v-else>
                  <button
                    type="button"
                    class="voice-btn"
                    :class="{ recording: voice.state === 'recording' }"
                    @click="voice.state === 'recording' ? stopRecording() : startRecording()"
                  >
                    <span class="voice-dot"></span>
                    {{ voice.state === 'recording' ? `录音中 ${voice.seconds}s · 点击停止` : '点击开始录音' }}
                  </button>
                  <p class="field-hint-sm">最多 {{ voiceMaxSec }} 秒，平安夜拆信时才能听到</p>
                </template>
                <p v-if="voice.error" class="img-error">{{ voice.error }}</p>
              </div>
            </section>

            <section v-if="myTreeCode" class="field">
              <label class="visit-check">
                <input v-model="fromTree" type="checkbox" />
                <span>留下我的树号 {{ myTreeCode }}，邀 TA 回访</span>
              </label>
            </section>

            <p v-if="prompt && !content.trim()" class="lock-note prompt-note">
              <img class="lock-ico" src="/emoji/i_bulb.png" alt="" />
              不知道写什么？试着回答 TA 的问题吧
            </p>

            <p class="lock-note">
              <img class="lock-ico" src="/emoji/i_locked.png" alt="" />
              留言先保密，平安夜 20:00 树主才能拆开
            </p>

            <button class="submit-btn" type="button" :disabled="!canSubmit || submitting" @click="handleSubmit">
              <span v-if="submitting" class="spinner"></span>
              {{ submitting ? '正在挂上去…' : '挂到树上' }}
            </button>
          </div>
        </div>
      </div>
    </transition>
  </teleport>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { ORNAMENT_GROUPS, ornamentsOfGroup } from '../lib/ornaments.js';
import { PAPERS } from '../lib/papers.js';

const MAX_IMAGES = 3;
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

// 原版风格的推荐祝福语，点一下即可填入
const QUICK_WORDS = [
  '圣诞快乐，天天开心！',
  '新的一年，平安喜乐，万事顺意。',
  '谢谢你这一年的照顾，新年一起看雪呀。',
  '愿你被这个世界温柔以待。',
  '好想和你一起过圣诞！',
  '记得留一块蛋糕给我～',
];

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  slotIndex: { type: Number, default: 0 },
  maxLength: { type: Number, default: 2000 },
  voiceMaxSec: { type: Number, default: 30 },
  submitting: { type: Boolean, default: false },
  // 树主的自定义提问（为空则不显示）
  prompt: { type: String, default: '' },
  // 本机种过的树号：有则允许访客留下树号邀回访
  myTreeCode: { type: String, default: '' },
});

const emit = defineEmits(['update:modelValue', 'submit']);

const ornamentType = ref('ball');
const ornGroup = ref('xmas');
const groupOrnaments = computed(() => ornamentsOfGroup(ornGroup.value));
const senderName = ref('');
const anonymous = ref(false);
const content = ref('');
const textareaRef = ref(null);
const fileInputRef = ref(null);
const images = ref([]);
const imgError = ref('');

/* ---------- 信纸 / 点歌 ---------- */
const paper = ref('kraft');
const songOpen = ref(false);
const songTitle = ref('');
const songArtist = ref('');
const songLyric = ref('');

/* ---------- 语音 ---------- */
const voiceSupported =
  typeof navigator !== 'undefined' &&
  Boolean(navigator.mediaDevices?.getUserMedia) &&
  typeof window !== 'undefined' &&
  typeof window.MediaRecorder === 'function';
const voiceOpen = ref(false);
const voice = reactive({ state: 'idle', url: '', blob: null, seconds: 0, error: '' });
let mediaRecorder = null;
let mediaStream = null;
let voiceTimer = 0;
const voiceHint = computed(() => {
  if (voice.state === 'done') return '已录好';
  if (voice.state === 'recording') return `录音中 ${voice.seconds}s`;
  return '选填';
});

function toggleVoice() {
  voiceOpen.value = !voiceOpen.value;
  if (!voiceOpen.value && voice.state === 'recording') stopRecording();
}

function pickMime() {
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
  for (const m of candidates) {
    if (window.MediaRecorder.isTypeSupported(m)) return m;
  }
  return '';
}

async function startRecording() {
  if (voice.state === 'recording' || voice.state === 'done') return;
  voice.error = '';
  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mime = pickMime();
    mediaRecorder = new window.MediaRecorder(mediaStream, mime ? { mimeType: mime } : undefined);
    const chunks = [];
    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size) chunks.push(e.data);
    };
    mediaRecorder.onstop = () => {
      clearInterval(voiceTimer);
      releaseStream();
      if (!chunks.length) {
        voice.state = 'idle';
        voice.error = '没有录到声音，再试一次';
        return;
      }
      const type = mediaRecorder.mimeType || mime || 'audio/webm';
      voice.blob = new Blob(chunks, { type });
      voice.url = URL.createObjectURL(voice.blob);
      voice.state = 'done';
    };
    mediaRecorder.onerror = () => {
      releaseStream();
      voice.state = 'idle';
      voice.error = '录音失败，请检查麦克风权限';
    };
    mediaRecorder.start(250);
    voice.state = 'recording';
    voice.seconds = 0;
    voiceTimer = setInterval(() => {
      voice.seconds += 1;
      if (voice.seconds >= props.voiceMaxSec) stopRecording();
    }, 1000);
  } catch (err) {
    releaseStream();
    voice.error = err?.name === 'NotAllowedError' ? '没有拿到麦克风权限，请在浏览器设置里允许' : '当前设备不支持录音';
  }
}

function stopRecording() {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
  else {
    clearInterval(voiceTimer);
    releaseStream();
    voice.state = 'idle';
  }
}

function releaseStream() {
  clearInterval(voiceTimer);
  if (mediaStream) {
    for (const track of mediaStream.tracks) track.stop();
  }
  mediaStream = null;
  mediaRecorder = null;
}

function clearVoice() {
  if (voice.url) URL.revokeObjectURL(voice.url);
  voice.state = 'idle';
  voice.url = '';
  voice.blob = null;
  voice.seconds = 0;
  voice.error = '';
}

/* ---------- 串门 ---------- */
const fromTree = ref(false);

const slotNo = computed(() => props.slotIndex + 1);
const contentLength = computed(() => [...(content.value || '')].length);
const hasSong = computed(() => Boolean(songTitle.value.trim()));
const canSubmit = computed(
  () =>
    (anonymous.value || Boolean(senderName.value.trim())) &&
    (Boolean(content.value.trim()) || images.value.length > 0 || hasSong.value || Boolean(voice.blob))
);

function appendPhrase(phrase) {
  const cur = content.value || '';
  if (!cur.trim()) {
    content.value = phrase;
    return;
  }
  const merged = cur.endsWith('\n') || cur.endsWith(' ') ? cur + phrase : `${cur} ${phrase}`;
  content.value = [...merged].slice(0, props.maxLength).join('');
}

function clearImages() {
  for (const img of images.value) URL.revokeObjectURL(img.preview);
  images.value = [];
  imgError.value = '';
}

function onPickFiles(e) {
  const files = Array.from(e.target.files || []);
  e.target.value = '';
  if (!files.length) return;
  imgError.value = '';
  const remain = MAX_IMAGES - images.value.length;
  const accepted = [];
  for (const f of files) {
    if (images.value.length + accepted.length >= MAX_IMAGES) {
      imgError.value = `最多上传 ${MAX_IMAGES} 张图片`;
      break;
    }
    if (!ALLOWED_TYPES.includes(f.type)) {
      imgError.value = '只支持 jpg / png / webp / gif 图片';
      continue;
    }
    if (f.size > IMAGE_MAX_BYTES) {
      imgError.value = '单张图片不能超过 5MB';
      continue;
    }
    accepted.push({ file: f, preview: URL.createObjectURL(f) });
  }
  if (accepted.length > remain) accepted.length = remain;
  images.value = [...images.value, ...accepted];
}

function removeImage(i) {
  const [removed] = images.value.splice(i, 1);
  if (removed) URL.revokeObjectURL(removed.preview);
}

/* ---------- 软键盘适配：弹窗打开时固定视口，键盘弹起时让面板贴在可视区顶部 ---------- */
const vv = reactive({ height: 0, top: 0, windowHeight: 0 });
let vvHandler = null;
let savedScrollY = 0;

function readViewport() {
  const v = window.visualViewport;
  vv.height = v ? v.height : window.innerHeight;
  vv.top = v ? v.offsetTop : 0;
  vv.windowHeight = window.innerHeight;
}

const sheetStyle = computed(() => {
  const keyboardOpen = vv.windowHeight > 0 && vv.height < vv.windowHeight - 120;
  if (!keyboardOpen) return {};
  return {
    top: `${Math.max(8, vv.top + 8)}px`,
    bottom: 'auto',
    maxHeight: `${Math.max(240, vv.height - 16)}px`,
  };
});

function lockPage() {
  savedScrollY = window.scrollY || 0;
  document.documentElement.classList.add('modal-open');
  document.body.style.position = 'fixed';
  document.body.style.top = `-${savedScrollY}px`;
  document.body.style.left = '0';
  document.body.style.right = '0';
  document.body.style.width = '100%';
}

function unlockPage() {
  document.documentElement.classList.remove('modal-open');
  document.body.style.position = '';
  document.body.style.top = '';
  document.body.style.left = '';
  document.body.style.right = '';
  document.body.style.width = '';
  window.scrollTo(0, savedScrollY);
}

function bindViewport() {
  readViewport();
  if (window.visualViewport) {
    vvHandler = readViewport;
    window.visualViewport.addEventListener('resize', vvHandler);
    window.visualViewport.addEventListener('scroll', vvHandler);
  }
}

function unbindViewport() {
  if (window.visualViewport && vvHandler) {
    window.visualViewport.removeEventListener('resize', vvHandler);
    window.visualViewport.removeEventListener('scroll', vvHandler);
  }
  vvHandler = null;
}

function onKeydown(e) {
  if (e.key === 'Escape') requestClose();
}

watch(
  () => props.modelValue,
  async (open) => {
    if (open) {
      ornamentType.value = 'ball';
      ornGroup.value = 'xmas';
      anonymous.value = false;
      content.value = '';
      clearImages();
      paper.value = 'kraft';
      songOpen.value = false;
      songTitle.value = '';
      songArtist.value = '';
      songLyric.value = '';
      clearVoice();
      voiceOpen.value = false;
      fromTree.value = false;
      try {
        senderName.value = localStorage.getItem('deco_sender_name') || '';
      } catch {
        senderName.value = '';
      }
      lockPage();
      bindViewport();
      document.addEventListener('keydown', onKeydown);
      await nextTick();
      if (!senderName.value) textareaRef.value?.focus();
    } else {
      document.removeEventListener('keydown', onKeydown);
      unbindViewport();
      unlockPage();
    }
  }
);

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown);
  unbindViewport();
  clearImages();
  releaseStream();
  if (voice.url) URL.revokeObjectURL(voice.url);
  if (props.modelValue) unlockPage();
});

function requestClose() {
  if (props.submitting) return;
  emit('update:modelValue', false);
}

function handleSubmit() {
  if (!canSubmit.value || props.submitting) return;
  const payload = {
    slotIndex: props.slotIndex,
    senderName: anonymous.value ? '' : senderName.value.trim(),
    anonymous: anonymous.value,
    ornamentType: ornamentType.value,
    content: content.value.trim(),
    imageFiles: images.value.map((i) => i.file),
    paper: paper.value,
    song: hasSong.value
      ? { title: songTitle.value.trim(), artist: songArtist.value.trim(), lyric: songLyric.value.trim() }
      : null,
    // 语音 Blob 交给父组件上传，扩展名由 MIME 决定
    voiceBlob: voice.blob || null,
    fromTree: fromTree.value && !anonymous.value ? props.myTreeCode : '',
  };
  if (!anonymous.value) {
    try {
      localStorage.setItem('deco_sender_name', payload.senderName);
    } catch {
      /* 忽略 */
    }
  }
  emit('submit', payload);
}

function close() {
  emit('update:modelValue', false);
}

defineExpose({ close, setOrnament: (id) => (ornamentType.value = id) });
</script>

<style scoped>
.sheet-mask {
  position: fixed;
  inset: 0;
  z-index: 120;
  background: rgba(2, 8, 24, 0.62);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  backdrop-filter: blur(2px);
  -webkit-backdrop-filter: blur(2px);
}

.sheet {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  max-width: 520px;
  margin: 0 auto;
  max-height: 88dvh;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  background: linear-gradient(180deg, #16305c 0%, #0c1f45 58%, #081733 100%);
  border-radius: 26px 26px 0 0;
  border-top: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 -18px 60px rgba(0, 0, 0, 0.55);
  padding: 8px 20px calc(20px + env(safe-area-inset-bottom));
  animation: sheet-up 0.32s cubic-bezier(0.22, 0.9, 0.3, 1);
}

.sheet-handle {
  width: 42px;
  height: 5px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.22);
  margin: 2px auto 12px;
}

.sheet-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 12px;
}
.sheet-eyebrow {
  margin: 0 0 4px;
  font-size: 12px;
  letter-spacing: 0.08em;
  color: var(--warm);
  opacity: 0.9;
}
.sheet-title {
  margin: 0;
  font-family: var(--font-serif);
  font-weight: 700;
  font-size: 22px;
  color: var(--cream);
  text-shadow: 0 0 18px rgba(255, 207, 122, 0.35);
}
.close-btn {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: var(--cream-dim);
  font-size: 14px;
  line-height: 1;
  flex: none;
}

.field {
  margin-bottom: 14px;
}
.field-label {
  display: block;
  font-size: 13px;
  color: var(--cream-dim);
  margin-bottom: 8px;
}
.field-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.field-row .field-label {
  margin-bottom: 0;
}

.seg {
  display: inline-flex;
  padding: 3px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.13);
}
.seg-btn {
  min-width: 56px;
  height: 28px;
  padding: 0 14px;
  border-radius: 999px;
  font-size: 12px;
  color: rgba(255, 244, 220, 0.6);
  transition: all 0.16s ease;
}
.seg-btn.active {
  background: linear-gradient(135deg, #ffe1a1, #f5a53f);
  color: #3a1d08;
  font-weight: 700;
  box-shadow: 0 2px 10px rgba(245, 154, 58, 0.35);
}
.anon-note {
  margin: 0;
  padding: 11px 14px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px dashed rgba(255, 207, 122, 0.38);
  font-size: 13px;
  line-height: 1.5;
  color: rgba(255, 244, 220, 0.72);
}

.counter {
  font-size: 12px;
  color: rgba(255, 244, 220, 0.5);
  font-variant-numeric: tabular-nums;
}
.counter.near {
  color: #ff9a8a;
}

.orn-tabs {
  display: flex;
  gap: 6px;
  margin-bottom: 8px;
}
.orn-tab {
  flex: 1;
  height: 28px;
  border-radius: 14px;
  font-size: 12px;
  color: rgba(255, 244, 220, 0.6);
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  transition: all 0.16s ease;
}
.orn-tab.active {
  color: var(--warm);
  background: rgba(255, 207, 122, 0.16);
  border-color: rgba(255, 207, 122, 0.6);
}
.orn-row {
  display: grid;
  grid-template-rows: repeat(2, auto);
  grid-auto-flow: column;
  grid-auto-columns: minmax(58px, 1fr);
  gap: 6px 8px;
  overflow-x: auto;
  padding: 4px 2px 8px;
  margin: 0 -4px;
  scrollbar-width: none;
  scroll-behavior: smooth;
  /* 右侧渐隐，提示可以横向滑动 */
  -webkit-mask-image: linear-gradient(90deg, #000 88%, transparent 100%);
  mask-image: linear-gradient(90deg, #000 88%, transparent 100%);
}
.orn-row::-webkit-scrollbar {
  display: none;
}
.orn-pick {
  flex: none;
  width: 66px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
}
.orn-pick-img {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.06);
  border: 2px solid transparent;
  transition: all 0.18s ease;
}
.orn-pick-img img {
  width: 38px;
  height: 38px;
}
.orn-pick-name {
  font-size: 11px;
  color: rgba(255, 244, 220, 0.55);
}
.orn-pick.active .orn-pick-img {
  background: rgba(255, 207, 122, 0.16);
  border-color: var(--warm);
  box-shadow: 0 0 18px rgba(255, 207, 122, 0.35);
  transform: scale(1.04);
}
.orn-pick.active .orn-pick-name {
  color: var(--warm);
}

.quick-row {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 8px 2px 2px;
  margin: 0 -2px;
  scrollbar-width: none;
}
.quick-row::-webkit-scrollbar {
  display: none;
}
.quick-chip {
  flex: none;
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: var(--cream-dim);
  font-size: 12px;
  white-space: nowrap;
  transition: all 0.16s ease;
}
.quick-chip:active {
  background: rgba(255, 207, 122, 0.18);
  border-color: rgba(255, 207, 122, 0.6);
  color: var(--warm);
}

.img-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.img-thumb {
  position: relative;
  width: 72px;
  height: 72px;
  border-radius: 14px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.06);
}
.img-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.img-del {
  position: absolute;
  right: 4px;
  top: 4px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  font-size: 10px;
  line-height: 20px;
  text-align: center;
}
.img-add {
  width: 72px;
  height: 72px;
  border-radius: 14px;
  border: 1.5px dashed rgba(255, 255, 255, 0.32);
  background: rgba(255, 255, 255, 0.04);
  color: rgba(255, 244, 220, 0.62);
  font-size: 11px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
}
.img-add-plus {
  font-size: 22px;
  line-height: 1;
  font-weight: 200;
}
.file-input {
  display: none;
}
.img-error {
  margin: 6px 0 0;
  font-size: 12px;
  color: #ff9a8a;
}

.text-input,
.text-area {
  width: 100%;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 14px;
  padding: 12px 14px;
  font-size: 16px; /* iOS 低于 16px 会触发聚焦缩放 */
  color: var(--cream);
  transition: border-color 0.18s ease, background 0.18s ease;
}
.text-input:focus,
.text-area:focus {
  border-color: rgba(255, 207, 122, 0.7);
  background: rgba(255, 255, 255, 0.1);
}
.text-area {
  resize: none;
  line-height: 1.6;
  min-height: 96px;
}

/* ---------- 树主提问 ---------- */
.prompt-box {
  position: relative;
  margin: 0 0 14px;
  padding: 12px 14px 12px 16px;
  border-radius: 16px;
  background: rgba(255, 207, 122, 0.1);
  border: 1px solid rgba(255, 207, 122, 0.3);
}
.prompt-tag {
  position: absolute;
  left: 12px;
  top: -9px;
  font-size: 10px;
  letter-spacing: 0.08em;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--warm);
  color: #3a1d08;
  font-weight: 700;
}
.prompt-text {
  margin: 4px 0 0;
  font-family: var(--font-serif);
  font-size: 16px;
  line-height: 1.55;
  color: var(--cream);
}

/* ---------- 信纸皮肤 ---------- */
.paper-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}
.paper-pick {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
}
.paper-swatch {
  width: 100%;
  height: 46px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: var(--paper-bg);
  color: var(--paper-ink);
  font-family: var(--paper-font);
  font-size: 15px;
  border: 2px solid transparent;
  transition: all 0.16s ease;
}
.paper-name {
  font-size: 11px;
  color: rgba(255, 244, 220, 0.55);
}
.paper-pick.active .paper-swatch {
  border-color: var(--warm);
  box-shadow: 0 0 14px rgba(255, 207, 122, 0.4);
  transform: scale(1.03);
}
.paper-pick.active .paper-name {
  color: var(--warm);
}

/* ---------- 选填扩展：点歌 / 语音 ---------- */
.extra-toggle {
  width: 100%;
  height: 46px;
  padding: 0 14px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.13);
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--cream);
  font-size: 14px;
}
.extra-toggle.open {
  border-color: rgba(255, 207, 122, 0.5);
  background: rgba(255, 207, 122, 0.08);
}
.extra-ico {
  width: 16px;
  height: 16px;
  object-fit: contain;
}
.extra-text {
  flex: none;
}
.extra-hint {
  flex: 1;
  min-width: 0;
  text-align: right;
  font-size: 12px;
  color: rgba(255, 244, 220, 0.45);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.extra-arrow {
  font-size: 18px;
  color: var(--warm);
  line-height: 1;
}
.extra-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
  padding: 12px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px dashed rgba(255, 255, 255, 0.14);
}
.extra-input {
  font-size: 15px;
  padding: 10px 12px;
}
.extra-lyric {
  min-height: 60px;
  resize: none;
}
.voice-panel {
  align-items: stretch;
}
.voice-btn {
  height: 48px;
  border-radius: 24px;
  background: rgba(214, 58, 47, 0.18);
  border: 1px solid rgba(214, 58, 47, 0.45);
  color: #ffcfc8;
  font-size: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
}
.voice-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #ff7a6a;
  box-shadow: 0 0 10px #ff7a6a;
}
.voice-btn.recording .voice-dot {
  animation: pulse 0.9s ease-in-out infinite;
}
@keyframes pulse {
  50% {
    transform: scale(1.6);
    opacity: 0.6;
  }
}
.voice-player {
  width: 100%;
  height: 40px;
}
.voice-redo {
  height: 36px;
  border-radius: 18px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: var(--cream-dim);
  font-size: 13px;
}
.field-hint-sm {
  margin: 0;
  font-size: 11px;
  color: rgba(255, 244, 220, 0.45);
  text-align: center;
}
.prompt-note {
  margin-top: -4px;
}

/* ---------- 串门 ---------- */
.visit-check {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.13);
  font-size: 13px;
  color: var(--cream-dim);
  cursor: pointer;
}
.visit-check input {
  width: 18px;
  height: 18px;
  accent-color: var(--warm);
  margin: 0;
  flex: none;
}

.lock-note {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 2px 0 14px;
  font-size: 12px;
  color: rgba(255, 244, 220, 0.55);
}
.lock-ico {
  width: 12px;
  height: 12px;
  object-fit: contain;
}

.submit-btn {
  width: 100%;
  height: 50px;
  border-radius: 25px;
  background: linear-gradient(135deg, #ffe1a1 0%, #ffbe55 55%, #f59a3a 100%);
  color: #3a1d08;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.04em;
  box-shadow: 0 10px 26px rgba(245, 154, 58, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: transform 0.15s ease, opacity 0.15s ease;
}
.submit-btn:active:not(:disabled) {
  transform: scale(0.98);
}
.submit-btn:disabled {
  opacity: 0.45;
  box-shadow: none;
}
.spinner {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2px solid rgba(58, 29, 8, 0.25);
  border-top-color: #3a1d08;
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.sheet-fade-enter-active,
.sheet-fade-leave-active {
  transition: opacity 0.24s ease;
}
.sheet-fade-enter-from,
.sheet-fade-leave-to {
  opacity: 0;
}
</style>
