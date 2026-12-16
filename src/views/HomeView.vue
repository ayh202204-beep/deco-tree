<template>
  <div class="home">
    <div class="home-bg" aria-hidden="true"></div>
    <div class="home-inner">
      <header class="hero">
        <p class="hero-eyebrow">✦ 圣诞树留言箱 ✦</p>
        <h1>种一棵自己的<br />圣诞树</h1>
        <p class="hero-sub">把朋友们的祝福挂满枝头，留言先保密，平安夜 20:00 一起拆开</p>
      </header>

      <section v-if="myTrees.length" class="card my-card">
        <p class="card-label">我种过的树</p>
        <div class="my-list">
          <router-link v-for="t in myTrees" :key="t.code" class="my-chip" :to="`/t/${t.code}`">
            <span class="my-chip-name">{{ t.ownerName }} 的树</span>
            <span class="my-chip-code">No.{{ t.code }}</span>
          </router-link>
        </div>
      </section>

      <section class="card">
        <p class="card-label">第一步 · 布置我的树</p>

        <label class="field-label" for="owner-name">树主昵称</label>
        <input
          id="owner-name"
          v-model="ownerName"
          class="input"
          type="text"
          maxlength="12"
          placeholder="朋友看到的名字，如：小鹿"
          autocomplete="off"
        />

        <label class="field-label" for="passcode">管理口令</label>
        <input
          id="passcode"
          v-model="passcode"
          class="input code-input"
          type="tel"
          inputmode="numeric"
          maxlength="6"
          placeholder="4~6 位数字"
          @input="onPasscodeInput"
        />
        <p class="field-hint">换手机或清微信缓存后，用它找回树主管理权</p>

        <p class="field-label">树顶挂件</p>
        <div class="topper-row">
          <button
            v-for="t in TOPPERS"
            :key="t.id"
            type="button"
            class="topper-pick"
            :class="{ active: topperType === t.id }"
            @click="topperType = t.id"
          >
            <span class="topper-img"><img :src="t.art" :alt="t.name" /></span>
            <span class="topper-name">{{ t.name }}</span>
          </button>
        </div>

        <p class="field-label">冬夜皮肤</p>
        <div class="theme-row">
          <button
            v-for="t in THEMES"
            :key="t.id"
            type="button"
            class="theme-pick"
            :class="{ active: theme === t.id }"
            @click="theme = t.id"
          >
            <span class="theme-img" :style="{ backgroundImage: `url(${t.bg})` }"></span>
            <span class="theme-name">{{ t.name }}</span>
          </button>
        </div>

        <div class="field-row">
          <label class="field-label" for="prompt">想问朋友们什么？<span class="opt">选填</span></label>
          <span class="counter">{{ promptLength }}/60</span>
        </div>
        <textarea
          id="prompt"
          v-model="prompt"
          class="input prompt-input"
          rows="2"
          maxlength="60"
          placeholder="给朋友们一个具体的留言方向，留空则显示默认标题"
        ></textarea>
        <div class="preset-row">
          <button v-for="p in PROMPT_PRESETS" :key="p" type="button" class="preset-chip" @click="prompt = p">
            {{ p }}
          </button>
        </div>
        <p class="field-hint">有具体话题，朋友们更容易下笔</p>

        <button class="primary-btn" type="button" :disabled="creating" @click="createTree">
          <span v-if="creating" class="btn-spinner"></span>
          {{ creating ? '正在种树…' : '一键种下圣诞树' }}
        </button>
      </section>

      <div class="or"><span>或者</span></div>

      <section class="card">
        <p class="card-label">第二步 · 去给好友挂个祝福</p>
        <div class="jump-row">
          <input
            v-model="jumpCode"
            class="input jump-input"
            type="tel"
            inputmode="numeric"
            maxlength="6"
            placeholder="输入 6 位树号"
            @input="onJumpInput"
            @keyup.enter="goTree"
          />
          <button class="ghost-btn" type="button" @click="goTree">去挂祝福</button>
        </div>
      </section>

      <footer class="foot">
        <p>🌲 留言先保密 · 平安夜 20:00 树主才能拆开</p>
      </footer>
    </div>

    <ToastHost />
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import ToastHost from '../components/ToastHost.vue';
import { api } from '../lib/api.js';
import { TOPPERS } from '../lib/ornaments.js';
import { PROMPT_PRESETS, THEMES } from '../lib/themes.js';
import { getMyTrees, saveMyTree, saveOwnerToken } from '../lib/store.js';
import { showToast } from '../lib/toast.js';
import { computed } from 'vue';

const router = useRouter();

const ownerName = ref('');
const passcode = ref('');
const topperType = ref('snowman');
const theme = ref('aurora');
const prompt = ref('');
const promptLength = computed(() => [...(prompt.value || '')].length);
const creating = ref(false);

const jumpCode = ref('');
const myTrees = ref([]);

onMounted(() => {
  myTrees.value = getMyTrees();
  // 从微信/朋友链接带过来的 ?code=XXXXXX 直接预填
  const codeFromQuery = new URLSearchParams(window.location.search).get('code');
  if (codeFromQuery && /^\d{6}$/.test(codeFromQuery)) jumpCode.value = codeFromQuery;
});

function onPasscodeInput(e) {
  passcode.value = String(e.target.value || '').replace(/\D/g, '').slice(0, 6);
}
function onJumpInput(e) {
  jumpCode.value = String(e.target.value || '').replace(/\D/g, '').slice(0, 6);
}

async function createTree() {
  if (creating.value) return;
  const name = ownerName.value.trim();
  if (!name) {
    showToast('先给自己起个昵称吧');
    return;
  }
  if (!/^\d{4,6}$/.test(passcode.value)) {
    showToast('口令需为 4~6 位数字');
    return;
  }
  creating.value = true;
  try {
    const data = await api.createTree({
      ownerName: name,
      passcode: passcode.value,
      topperType: topperType.value,
      theme: theme.value,
      prompt: prompt.value.trim(),
    });
    saveOwnerToken(data.treeCode, data.ownerToken);
    saveMyTree(data.tree);
    showToast(`种好啦！你的树号是 ${data.treeCode}`);
    router.push(`/t/${data.treeCode}`);
  } catch (err) {
    showToast(err?.message || '建树失败，请再试一次');
  } finally {
    creating.value = false;
  }
}

function goTree() {
  const code = jumpCode.value.trim();
  if (!/^\d{6}$/.test(code)) {
    showToast('树号是 6 位数字哦');
    return;
  }
  router.push(`/t/${code}`);
}
</script>

<style scoped>
.home {
  position: relative;
  height: 100dvh;
  height: 100svh;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  background: #071637;
}
.home-bg {
  position: fixed;
  inset: 0;
  background: #061230 url('/art/bg.svg') center / cover no-repeat;
  z-index: 0;
}
.home-bg::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(4, 11, 32, 0.52) 0%, rgba(4, 11, 32, 0.74) 42%, rgba(4, 11, 32, 0.9) 100%);
}
.home-inner {
  position: relative;
  z-index: 1;
  width: min(100%, 430px);
  margin: 0 auto;
  padding: calc(38px + env(safe-area-inset-top)) 20px calc(30px + env(safe-area-inset-bottom));
}

.hero {
  text-align: center;
  padding: 8px 0 22px;
}
.hero-eyebrow {
  margin: 0 0 12px;
  font-size: 12px;
  letter-spacing: 0.28em;
  color: var(--warm);
  opacity: 0.9;
}
.hero h1 {
  margin: 0 0 12px;
  font-family: var(--font-serif);
  font-size: 36px;
  line-height: 1.28;
  letter-spacing: 0.06em;
  color: #fff4dc;
  text-shadow: 0 0 28px rgba(255, 207, 122, 0.5), 0 2px 4px rgba(3, 12, 32, 0.6);
}
.hero-sub {
  margin: 0 auto;
  max-width: 300px;
  font-size: 13px;
  line-height: 1.7;
  color: rgba(255, 244, 220, 0.72);
}

.card {
  border-radius: 24px;
  padding: 18px 18px 20px;
  background: rgba(10, 26, 58, 0.68);
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  margin-bottom: 16px;
}
.card-label {
  margin: 0 0 14px;
  font-size: 12px;
  letter-spacing: 0.08em;
  color: var(--warm);
}
.field-label {
  display: block;
  font-size: 13px;
  color: var(--cream-dim);
  margin: 0 0 8px;
}
.field-hint {
  margin: 6px 0 14px;
  font-size: 11px;
  color: rgba(255, 244, 220, 0.42);
}
.input {
  width: 100%;
  height: 48px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.14);
  padding: 0 14px;
  font-size: 16px;
  color: var(--cream);
  margin-bottom: 14px;
  transition: border-color 0.18s ease, background 0.18s ease;
}
.input:focus {
  border-color: rgba(255, 207, 122, 0.7);
  background: rgba(255, 255, 255, 0.1);
}
.code-input {
  letter-spacing: 0.18em;
  font-variant-numeric: tabular-nums;
}

.topper-row {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6px;
  margin-bottom: 18px;
}
.topper-pick {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.topper-img {
  width: 54px;
  height: 54px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.06);
  border: 2px solid transparent;
  transition: all 0.18s ease;
}
.topper-img img {
  width: 42px;
  height: 42px;
  object-fit: contain;
}
.topper-name {
  font-size: 11px;
  color: rgba(255, 244, 220, 0.55);
}
.topper-pick.active .topper-img {
  border-color: var(--warm);
  background: rgba(255, 207, 122, 0.16);
  box-shadow: 0 0 20px rgba(255, 207, 122, 0.35);
  transform: scale(1.05);
}
.topper-pick.active .topper-name {
  color: var(--warm);
}

.theme-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-bottom: 18px;
}
.theme-pick {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.theme-img {
  width: 100%;
  aspect-ratio: 16 / 10;
  border-radius: 12px;
  background-size: cover;
  background-position: center 20%;
  border: 2px solid rgba(255, 255, 255, 0.08);
  transition: all 0.18s ease;
}
.theme-name {
  font-size: 11px;
  color: rgba(255, 244, 220, 0.55);
}
.theme-pick.active .theme-img {
  border-color: var(--warm);
  box-shadow: 0 0 20px rgba(255, 207, 122, 0.35);
  transform: scale(1.03);
}
.theme-pick.active .theme-name {
  color: var(--warm);
}
.field-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.field-row .field-label {
  margin-bottom: 8px;
}
.opt {
  margin-left: 6px;
  font-size: 11px;
  color: rgba(255, 244, 220, 0.4);
}
.counter {
  font-size: 12px;
  color: rgba(255, 244, 220, 0.5);
  font-variant-numeric: tabular-nums;
}
.prompt-input {
  resize: none;
  line-height: 1.5;
  min-height: 68px;
  font-size: 15px;
}
.preset-row {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 8px 2px 4px;
  margin: 0 -2px;
  scrollbar-width: none;
}
.preset-row::-webkit-scrollbar {
  display: none;
}
.preset-chip {
  flex: none;
  height: 32px;
  padding: 0 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: var(--cream-dim);
  font-size: 12px;
  white-space: nowrap;
}
.preset-chip:active {
  background: rgba(255, 207, 122, 0.18);
  border-color: rgba(255, 207, 122, 0.6);
  color: var(--warm);
}

.primary-btn {
  width: 100%;
  height: 52px;
  border-radius: 26px;
  background: linear-gradient(135deg, #ffe8b4 0%, #ffc463 52%, #f59a3a 100%);
  color: #3a1d08;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.04em;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-shadow: 0 12px 28px rgba(245, 154, 58, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.55);
  transition: transform 0.15s ease, opacity 0.15s ease;
}
.primary-btn:active:not(:disabled) {
  transform: scale(0.98);
}
.primary-btn:disabled {
  opacity: 0.6;
}
.btn-spinner {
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

.or {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 4px 0 16px;
  color: rgba(255, 244, 220, 0.4);
  font-size: 12px;
}
.or::before,
.or::after {
  content: '';
  flex: 1;
  height: 1px;
  background: rgba(255, 255, 255, 0.12);
}

.jump-row {
  display: flex;
  gap: 10px;
}
.jump-input {
  flex: 1;
  margin-bottom: 0;
  letter-spacing: 0.14em;
  font-variant-numeric: tabular-nums;
}
.ghost-btn {
  flex: none;
  height: 48px;
  padding: 0 18px;
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.09);
  border: 1px solid rgba(255, 207, 122, 0.45);
  color: var(--warm);
  font-size: 14px;
  font-weight: 600;
}
.ghost-btn:active {
  transform: scale(0.97);
}

.my-card {
  padding-bottom: 16px;
}
.my-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.my-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 14px;
  border-radius: 20px;
  background: rgba(255, 207, 122, 0.12);
  border: 1px solid rgba(255, 207, 122, 0.32);
  color: var(--cream);
  font-size: 13px;
  text-decoration: none;
}
.my-chip-code {
  font-size: 11px;
  color: var(--warm);
  font-variant-numeric: tabular-nums;
}

.foot {
  text-align: center;
  padding: 8px 0 4px;
  font-size: 11px;
  color: rgba(255, 244, 220, 0.4);
}
.foot p {
  margin: 4px 0;
}
</style>
