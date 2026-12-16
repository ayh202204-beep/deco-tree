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
            <section class="field">
              <label class="field-label">挑一个挂件</label>
              <div class="orn-row">
                <button
                  v-for="o in ORNAMENTS"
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
              <span class="field-label">谁可以看这条祝福</span>
              <div class="vis-row">
                <button
                  type="button"
                  class="vis-opt"
                  :class="{ active: !isPublic }"
                  @click="isPublic = false"
                >
                  <span class="vis-radio"></span>
                  <span class="vis-text">
                    <span class="vis-title">悄悄话 · 只给树主看</span>
                    <span class="vis-desc">平安夜 20:00 树主拆信时才能看到</span>
                  </span>
                </button>
                <button
                  type="button"
                  class="vis-opt"
                  :class="{ active: isPublic }"
                  @click="isPublic = true"
                >
                  <span class="vis-radio"></span>
                  <span class="vis-text">
                    <span class="vis-title">公开 · 所有人都能看</span>
                    <span class="vis-desc">其他来树上的朋友现在就能点开看</span>
                  </span>
                </button>
              </div>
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

            <p class="lock-note">
              <span class="lock-ico">{{ isPublic ? '🌍' : '🔒' }}</span>
              {{ isPublic ? '公开祝福会立刻显示在树上，谁都能点开看' : '留言先保密，平安夜 20:00 树主才能拆开' }}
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
import { ORNAMENTS } from '../lib/ornaments.js';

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
  submitting: { type: Boolean, default: false },
});

const emit = defineEmits(['update:modelValue', 'submit']);

const ornamentType = ref('ball');
const senderName = ref('');
const anonymous = ref(false);
const isPublic = ref(false);
const content = ref('');
const textareaRef = ref(null);
const fileInputRef = ref(null);
const images = ref([]);
const imgError = ref('');

const slotNo = computed(() => props.slotIndex + 1);
const contentLength = computed(() => [...(content.value || '')].length);
const canSubmit = computed(
  () =>
    (anonymous.value || Boolean(senderName.value.trim())) &&
    (Boolean(content.value.trim()) || images.value.length > 0)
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

watch(
  () => props.modelValue,
  async (open) => {
    if (open) {
      ornamentType.value = 'ball';
      anonymous.value = false;
      isPublic.value = false;
      content.value = '';
      clearImages();
      try {
        senderName.value = localStorage.getItem('deco_sender_name') || '';
      } catch {
        senderName.value = '';
      }
      lockPage();
      bindViewport();
      await nextTick();
      if (!senderName.value) textareaRef.value?.focus();
    } else {
      unbindViewport();
      unlockPage();
    }
  }
);

onBeforeUnmount(() => {
  unbindViewport();
  clearImages();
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
    public: isPublic.value,
    ornamentType: ornamentType.value,
    content: content.value.trim(),
    imageFiles: images.value.map((i) => i.file),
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

.vis-row {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.vis-opt {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 14px;
  text-align: left;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.13);
  transition: all 0.16s ease;
}
.vis-radio {
  flex: none;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0.4);
  display: grid;
  place-items: center;
}
.vis-radio::after {
  content: '';
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: transparent;
  transition: background 0.16s ease;
}
.vis-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.vis-title {
  font-size: 13px;
  color: var(--cream);
}
.vis-desc {
  font-size: 11px;
  color: rgba(255, 244, 220, 0.5);
}
.vis-opt.active {
  border-color: rgba(255, 207, 122, 0.75);
  background: rgba(255, 207, 122, 0.12);
}
.vis-opt.active .vis-radio {
  border-color: var(--warm);
}
.vis-opt.active .vis-radio::after {
  background: var(--warm);
}
.vis-opt.active .vis-title {
  color: var(--warm);
  font-weight: 600;
}
.counter {
  font-size: 12px;
  color: rgba(255, 244, 220, 0.5);
  font-variant-numeric: tabular-nums;
}
.counter.near {
  color: #ff9a8a;
}

.orn-row {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding: 4px 2px 8px;
  margin: 0 -4px;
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

.lock-note {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 2px 0 14px;
  font-size: 12px;
  color: rgba(255, 244, 220, 0.55);
}
.lock-ico {
  font-size: 12px;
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
