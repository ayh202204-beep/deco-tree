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
            <div v-if="draftRestored" class="draft-bar">
              <span>已为你恢复上次未发出的草稿</span>
              <button type="button" class="draft-clear" @click="resetDraftFields">清空重写</button>
            </div>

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
                  <span class="orn-pick-img"><img :src="o.art" :alt="o.name" loading="lazy" decoding="async" /></span>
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
                <span class="counter">{{ compressing ? '正在压缩大图…' : `${images.length}/${MAX_IMAGES} · 原图自动压缩` }}</span>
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
                  :disabled="compressing"
                  @click="fileInputRef?.click()"
                >
                  <span class="img-add-plus">{{ compressing ? '…' : '+' }}</span>
                  <span>{{ compressing ? '处理中' : '添加图片' }}</span>
                </button>
                <input
                  ref="fileInputRef"
                  class="file-input"
                  type="file"
                  accept="image/*"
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
import { compressImageFile } from '../lib/image.js';
import { clearWriteDraft, getWriteDraft, saveWriteDraft } from '../lib/store.js';
import { duckMusic, unduckMusic } from '../lib/music.js';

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
  // 当前树号：用于按树自动暂存草稿
  treeCode: { type: String, default: '' },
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
const compressing = ref(false);
const draftRestored = ref(false);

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
    duckMusic('record');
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
  unduckMusic('record');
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

async function onPickFiles(e) {
  const files = Array.from(e.target.files || []);
  e.target.value = '';
  if (!files.length) return;
  imgError.value = '';
  const remain = MAX_IMAGES - images.value.length;
  const accepted = [];
  compressing.value = true;
  try {
    for (const rawFile of files) {
      if (images.value.length + accepted.length >= MAX_IMAGES) {
        imgError.value = `最多上传 ${MAX_IMAGES} 张图片`;
        break;
      }
      let f = rawFile;
      try {
        f = await compressImageFile(rawFile);
      } catch (err) {
        imgError.value = err?.message || '图片处理失败，换一张试试';
        continue;
      }
      if (!ALLOWED_TYPES.includes(f.type)) {
        imgError.value = '只支持 jpg / png / webp / gif 图片';
        continue;
      }
      if (f.size > IMAGE_MAX_BYTES) {
        imgError.value = '压缩后仍超过 5MB，请换一张图片';
        continue;
      }
      accepted.push({ file: f, preview: URL.createObjectURL(f) });
    }
    if (accepted.length > remain) accepted.length = remain;
    images.value = [...images.value, ...accepted];
  } finally {
    compressing.value = false;
  }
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

function resetDraftFields() {
  ornamentType.value = 'ball';
  ornGroup.value = 'xmas';
  anonymous.value = false;
  content.value = '';
  paper.value = 'kraft';
  songOpen.value = false;
  songTitle.value = '';
  songArtist.value = '';
  songLyric.value = '';
  fromTree.value = false;
  draftRestored.value = false;
  clearWriteDraft(props.treeCode);
}

function persistDraftNow() {
  if (!props.treeCode) return;
  const hasAnything =
    Boolean(content.value.trim()) ||
    Boolean(songTitle.value.trim()) ||
    Boolean(songArtist.value.trim()) ||
    Boolean(songLyric.value.trim());
  if (!hasAnything) {
    clearWriteDraft(props.treeCode);
    return;
  }
  saveWriteDraft(props.treeCode, {
    ornamentType: ornamentType.value,
    ornGroup: ornGroup.value,
    paper: paper.value,
    anonymous: anonymous.value,
    content: content.value,
    songTitle: songTitle.value,
    songArtist: songArtist.value,
    songLyric: songLyric.value,
    fromTree: fromTree.value,
  });
}

watch(
  [ornamentType, ornGroup, paper, anonymous, content, songTitle, songArtist, songLyric, fromTree],
  () => {
    if (props.modelValue) persistDraftNow();
  }
);

watch(
  () => props.modelValue,
  async (open) => {
    if (open) {
      clearImages();
      clearVoice();
      voiceOpen.value = false;
      const saved = getWriteDraft(props.treeCode);
      if (saved && (saved.content || saved.songTitle)) {
        ornamentType.value = saved.ornamentType || 'ball';
        ornGroup.value = saved.ornGroup || 'xmas';
        anonymous.value = Boolean(saved.anonymous);
        content.value = saved.content || '';
        paper.value = saved.paper || 'kraft';
        songTitle.value = saved.songTitle || '';
        songArtist.value = saved.songArtist || '';
        songLyric.value = saved.songLyric || '';
        songOpen.value = Boolean(saved.songTitle || saved.songArtist || saved.songLyric);
        fromTree.value = Boolean(saved.fromTree);
        draftRestored.value = true;
      } else {
        ornamentType.value = 'ball';
        ornGroup.value = 'xmas';
        anonymous.value = false;
        content.value = '';
        paper.value = 'kraft';
        songOpen.value = false;
        songTitle.value = '';
        songArtist.value = '';
        songLyric.value = '';
        fromTree.value = false;
        draftRestored.value = false;
      }
      try {
        senderName.value = localStorage.getItem('deco_sender_name') || '';
      } catch {
        senderName.value = '';
      }
      lockPage();
      bindViewport();
      document.addEventListener('keydown', onKeydown);
      await nextTick();
      if (!senderName.value && !anonymous.value) textareaRef.value?.focus();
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
  background: rgba(5, 9, 18, 0.74);
  display: flex;
  align-items: flex-end;
  justify-content: center;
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
  background: var(--surface);
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
  border-top: 1px solid var(--line);
  box-shadow: 0 -12px 36px rgba(0, 0, 0, 0.45);
  padding: 8px 18px calc(22px + env(safe-area-inset-bottom));
  animation: sheet-up 0.24s var(--ease);
}

.sheet-handle {
  width: 36px;
  height: 4px;
  border-radius: 2px;
  background: var(--line-strong);
  margin: 2px auto 12px;
}

.sheet-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}
.sheet-eyebrow {
  margin: 0 0 4px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-2);
}
.sheet-title {
  margin: 0;
  font-family: var(--font-serif);
  font-weight: 600;
  font-size: 22px;
  color: var(--text);
}
.close-btn {
  width: 44px;
  height: 44px;
  margin: -4px -4px 0 0;
  border-radius: 50%;
  background: var(--surface-2);
  border: 1px solid var(--line);
  color: var(--text-2);
  font-size: 14px;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  transition: transform 0.15s ease, opacity 0.15s ease;
}
.close-btn:active {
  transform: scale(0.95);
  opacity: 0.8;
}

.sheet-body {
  display: block;
}

.field {
  margin-bottom: 16px;
}
.field-label {
  display: block;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2);
  margin-bottom: 8px;
}
.field-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}
.field-row .field-label {
  margin-bottom: 0;
}

.seg {
  display: inline-flex;
  padding: 3px;
  border-radius: 11px;
  background: var(--surface-2);
  border: 1px solid var(--line);
}
.seg-btn {
  min-width: 60px;
  height: 38px;
  padding: 0 14px;
  border-radius: 8px;
  font-size: 13px;
  color: var(--text-2);
  border: 1.5px solid transparent;
  transition: transform 0.15s ease, opacity 0.15s ease;
}
.seg-btn.active {
  background: var(--accent-soft);
  border-color: var(--accent);
  color: var(--accent);
  font-weight: 600;
}
.anon-note {
  margin: 0;
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--surface-2);
  border: 1px solid var(--line);
  font-size: 13px;
  line-height: 1.55;
  color: var(--text-2);
}

.counter {
  font-size: 12px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.counter.near {
  color: #e07a6f;
}

.orn-tabs {
  display: flex;
  gap: 6px;
  margin-bottom: 10px;
}
.orn-tab {
  flex: 1;
  min-height: 44px;
  border-radius: 10px;
  font-size: 13px;
  color: var(--text-2);
  background: var(--surface-2);
  border: 1.5px solid var(--line);
  transition: transform 0.15s ease, opacity 0.15s ease;
}
.orn-tab:active {
  transform: scale(0.98);
}
.orn-tab.active {
  color: var(--accent);
  background: var(--accent-soft);
  border-color: var(--accent);
  font-weight: 500;
}
.orn-row {
  display: grid;
  grid-template-rows: repeat(2, auto);
  grid-auto-flow: column;
  grid-auto-columns: minmax(62px, 1fr);
  gap: 8px;
  overflow-x: auto;
  padding: 2px 2px 6px;
  margin: 0 -2px;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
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
  padding: 6px 2px;
  border-radius: 12px;
  background: var(--surface-2);
  border: 1.5px solid var(--line);
  transition: transform 0.15s ease, opacity 0.15s ease;
}
.orn-pick:active {
  transform: scale(0.97);
}
.orn-pick-img {
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
}
.orn-pick-img img {
  width: 36px;
  height: 36px;
  object-fit: contain;
  display: block;
}
.orn-pick-name {
  max-width: 100%;
  font-size: 11px;
  line-height: 1.2;
  color: var(--text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.orn-pick.active {
  background: var(--accent-soft);
  border-color: var(--accent);
}
.orn-pick.active .orn-pick-name {
  color: var(--accent);
  font-weight: 500;
}

.quick-row {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 8px 2px 2px;
  margin: 0 -2px;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
}
.quick-row::-webkit-scrollbar {
  display: none;
}
.quick-chip {
  flex: none;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 10px;
  background: var(--surface-2);
  border: 1.5px solid var(--line);
  color: var(--text-2);
  font-size: 13px;
  white-space: nowrap;
  transition: transform 0.15s ease, opacity 0.15s ease;
}
.quick-chip:active {
  background: var(--accent-soft);
  border-color: var(--accent);
  color: var(--accent);
  transform: scale(0.98);
}

.img-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.img-thumb {
  position: relative;
  width: 76px;
  height: 76px;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--line);
  background: var(--surface-2);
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
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(11, 18, 32, 0.82);
  border: 1px solid var(--line-strong);
  color: var(--text);
  font-size: 11px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.img-add {
  width: 76px;
  height: 76px;
  border-radius: 12px;
  border: 1px dashed var(--line-strong);
  background: var(--surface-2);
  color: var(--text-2);
  font-size: 11px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  transition: transform 0.15s ease, opacity 0.15s ease;
}
.img-add:active {
  transform: scale(0.97);
  opacity: 0.85;
}
.img-add-plus {
  font-size: 20px;
  line-height: 1;
  font-weight: 400;
  color: var(--text);
}
.file-input {
  display: none;
}
.img-error {
  margin: 6px 0 0;
  font-size: 12px;
  color: #e07a6f;
}

.text-input,
.text-area {
  display: block;
  width: 100%;
  min-height: 46px;
  background: var(--surface-2);
  border: 1px solid var(--line-strong);
  border-radius: 12px;
  padding: 11px 14px;
  font-size: 16px; /* iOS 低于 16px 会触发聚焦缩放 */
  color: var(--text);
  transition: border-color 0.16s ease;
}
.text-input:focus,
.text-area:focus {
  border-color: var(--accent);
}
.text-area {
  resize: none;
  line-height: 1.6;
  min-height: 104px;
}

/* ---------- 树主提问 ---------- */
.prompt-box {
  margin: 0 0 16px;
  padding: 12px 14px;
  border-radius: var(--radius);
  background: var(--surface-2);
  border: 1px solid var(--line);
}
.prompt-tag {
  display: inline-block;
  font-size: 12px;
  font-weight: 500;
  color: var(--accent);
  margin-bottom: 4px;
}
.prompt-text {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 15px;
  line-height: 1.55;
  color: var(--text);
}

/* ---------- 信纸皮肤 ---------- */
.paper-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.paper-pick {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 6px;
  border-radius: 12px;
  background: var(--surface-2);
  border: 1.5px solid var(--line);
  transition: transform 0.15s ease, opacity 0.15s ease;
}
.paper-pick:active {
  transform: scale(0.97);
}
.paper-swatch {
  width: 100%;
  height: 42px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  background: var(--paper-bg);
  color: var(--paper-ink);
  font-family: var(--paper-font);
  font-size: 15px;
  border: 1px solid rgba(0, 0, 0, 0.08);
}
.paper-name {
  font-size: 11px;
  line-height: 1.2;
  color: var(--text-2);
}
.paper-pick.active {
  border-color: var(--accent);
  background: var(--accent-soft);
}
.paper-pick.active .paper-name {
  color: var(--accent);
  font-weight: 500;
}

/* ---------- 选填扩展：点歌 / 语音 ---------- */
.extra-toggle {
  width: 100%;
  min-height: 48px;
  padding: 0 14px;
  border-radius: 12px;
  background: var(--surface-2);
  border: 1.5px solid var(--line);
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--text);
  font-size: 14px;
  transition: transform 0.15s ease, opacity 0.15s ease;
}
.extra-toggle:active {
  transform: scale(0.99);
}
.extra-toggle.open {
  border-color: var(--accent);
  background: var(--accent-soft);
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
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.extra-arrow {
  font-size: 18px;
  color: var(--text-2);
  line-height: 1;
}
.extra-toggle.open .extra-arrow {
  color: var(--accent);
}
.extra-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
  padding: 12px;
  border-radius: 12px;
  background: var(--bg);
  border: 1px solid var(--line);
}
.extra-input {
  font-size: 16px;
  padding: 10px 12px;
}
.extra-lyric {
  min-height: 64px;
  resize: none;
}
.voice-panel {
  align-items: stretch;
}
.voice-btn {
  min-height: 48px;
  border-radius: var(--radius);
  background: rgba(184, 69, 58, 0.14);
  border: 1px solid rgba(184, 69, 58, 0.42);
  color: var(--text);
  font-size: 14px;
  font-weight: 500;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  transition: transform 0.15s ease, opacity 0.15s ease;
}
.voice-btn:active {
  transform: scale(0.985);
}
.voice-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--holly);
}
.voice-btn.recording .voice-dot {
  animation: pulse 0.9s ease-in-out infinite;
}
@keyframes pulse {
  50% {
    transform: scale(1.45);
    opacity: 0.45;
  }
}
.voice-player {
  width: 100%;
  height: 40px;
}
.voice-redo {
  min-height: 44px;
  border-radius: 12px;
  border: 1px solid var(--line-strong);
  background: transparent;
  color: var(--text-2);
  font-size: 13px;
}
.field-hint-sm {
  margin: 0;
  font-size: 12px;
  color: var(--text-3);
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
  min-height: 46px;
  padding: 10px 14px;
  border-radius: 12px;
  background: var(--surface-2);
  border: 1px solid var(--line);
  font-size: 13px;
  color: var(--text-2);
  cursor: pointer;
}
.visit-check input {
  width: 18px;
  height: 18px;
  accent-color: var(--accent);
  margin: 0;
  flex: none;
}

.lock-note {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 2px 0 14px;
  font-size: 12px;
  color: var(--text-3);
}
.lock-ico {
  width: 13px;
  height: 13px;
  object-fit: contain;
  opacity: 0.8;
}

.submit-btn {
  width: 100%;
  height: 48px;
  border-radius: var(--radius);
  background: var(--text);
  color: var(--on-paper);
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.01em;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: transform 0.15s ease, opacity 0.15s ease;
}
.submit-btn:active:not(:disabled) {
  transform: scale(0.985);
  opacity: 0.88;
}
.submit-btn:disabled {
  opacity: 0.45;
}
.spinner {
  width: 15px;
  height: 15px;
  border-radius: 50%;
  border: 2px solid rgba(22, 28, 40, 0.24);
  border-top-color: var(--on-paper);
  animation: spin 0.75s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.draft-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 10px;
  background: var(--accent-soft);
  border: 1px solid rgba(214, 180, 124, 0.35);
  font-size: 12px;
  color: var(--accent);
}
.draft-clear {
  flex: none;
  font-size: 12px;
  color: var(--text);
  padding: 2px 8px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.08);
}

.sheet-fade-enter-active,
.sheet-fade-leave-active {
  transition: opacity 0.2s ease;
}
.sheet-fade-enter-from,
.sheet-fade-leave-to {
  opacity: 0;
}
</style>
