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
              <label class="field-label" for="sender-name">你的署名</label>
              <input
                id="sender-name"
                v-model="senderName"
                class="text-input"
                type="text"
                :maxlength="12"
                placeholder="例：阿橘"
                enterkeyhint="next"
                autocomplete="off"
              />
            </section>

            <section class="field">
              <div class="field-row">
                <label class="field-label" for="blessing">想对 TA 说的话</label>
                <span class="counter" :class="{ near: contentLength > maxLength - 30 }">
                  {{ contentLength }}/{{ maxLength }}
                </span>
              </div>
              <textarea
                id="blessing"
                ref="textareaRef"
                v-model="content"
                class="text-area"
                rows="4"
                :maxlength="maxLength"
                placeholder="写一句只有拆开时才看到的悄悄话…"
              ></textarea>
            </section>

            <p class="lock-note">
              <span class="lock-ico">🔒</span>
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
import { ORNAMENTS } from '../lib/ornaments.js';

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  slotIndex: { type: Number, default: 0 },
  maxLength: { type: Number, default: 300 },
  submitting: { type: Boolean, default: false },
});

const emit = defineEmits(['update:modelValue', 'submit']);

const ornamentType = ref('ball');
const senderName = ref('');
const content = ref('');
const textareaRef = ref(null);

const slotNo = computed(() => props.slotIndex + 1);
const contentLength = computed(() => [...(content.value || '')].length);
const canSubmit = computed(() => Boolean(senderName.value.trim()) && Boolean(content.value.trim()));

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
      content.value = '';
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
    senderName: senderName.value.trim(),
    ornamentType: ornamentType.value,
    content: content.value.trim(),
  };
  try {
    localStorage.setItem('deco_sender_name', payload.senderName);
  } catch {
    /* 忽略 */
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
