<template>
  <div class="home">
    <div class="home-bg" aria-hidden="true"></div>
    <div class="home-inner">
      <header class="hero">
        <p class="hero-eyebrow">圣诞树留言箱</p>
        <h1>种一棵自己的圣诞树</h1>
        <p class="hero-sub">朋友们把祝福挂上枝头，留言先保密，平安夜 20:00 由你拆开。</p>
      </header>

      <!-- 本机已种过树：软限制拦截重复建树，直接引导回自己的树 -->
      <section v-if="primaryTree" class="card owned-card">
        <div class="owned-head">
          <span class="owned-topper">
            <img :src="getTopper(primaryTree.topperType).art" width="38" height="38" alt="" />
          </span>
          <div class="owned-info">
            <p class="owned-eyebrow">你已经种过一棵圣诞树啦</p>
            <h2 class="owned-name">{{ primaryTree.ownerName }} 的圣诞树</h2>
            <p class="owned-code">专属树号：{{ primaryTree.code }}</p>
          </div>
        </div>
        <p class="owned-hint">昵称、树顶挂件、冬夜皮肤和引导提问，都可以在树内「布置树」里随时修改。</p>
        <router-link class="btn btn-primary btn-block owned-cta" :to="`/t/${primaryTree.code}`">
          回到我的圣诞树
        </router-link>
        <div v-if="extraTrees.length" class="owned-extra">
          <p class="owned-extra-label">本机记录的其他圣诞树</p>
          <div class="my-list">
            <router-link v-for="t in extraTrees" :key="t.code" class="my-chip" :to="`/t/${t.code}`">
              <span class="my-chip-name">{{ t.ownerName }} 的树</span>
              <span class="my-chip-code">No.{{ t.code }}</span>
            </router-link>
          </div>
        </div>
      </section>

      <section v-else class="card">
        <p class="card-label">布置我的树</p>

        <div class="two-col">
          <div class="col-field">
            <label class="field-label" for="owner-name">树主昵称</label>
            <input
              id="owner-name"
              v-model="ownerName"
              class="input"
              type="text"
              maxlength="12"
              placeholder="如：小鹿"
              autocomplete="off"
            />
          </div>
          <div class="col-field">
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
          </div>
        </div>
        <p class="field-hint">口令用于换手机或清微信缓存后找回树主身份</p>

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
          <button
            v-for="p in PROMPT_PRESETS"
            :key="p"
            type="button"
            class="preset-chip"
            :class="{ active: prompt === p }"
            @click="prompt = p"
          >
            {{ p }}
          </button>
        </div>

        <button class="btn btn-primary btn-block primary-btn" type="button" :disabled="creating" @click="createTree">
          <span v-if="creating" class="btn-spinner"></span>
          {{ creating ? '正在种树…' : '种下我的圣诞树' }}
        </button>
      </section>

      <div class="or"><span>或者</span></div>

      <section class="card">
        <p class="card-label">给朋友挂个祝福</p>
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
          <button class="btn btn-secondary ghost-btn" type="button" @click="goTree">去挂祝福</button>
        </div>
      </section>

      <footer class="foot">
        <p>留言先保密，平安夜 20:00 树主才能拆开</p>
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
import { TOPPERS, getTopper } from '../lib/ornaments.js';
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
const primaryTree = computed(() => myTrees.value[0] || null);
const extraTrees = computed(() => myTrees.value.slice(1));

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
    router.push({ path: `/t/${data.treeCode}`, query: { welcome: '1' } });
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
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  background: var(--bg);
  color: var(--text);
  scrollbar-width: thin;
  scrollbar-color: rgba(236, 228, 214, 0.16) transparent;
}
.home::-webkit-scrollbar {
  width: 5px;
}
.home::-webkit-scrollbar-track {
  background: transparent;
}
.home::-webkit-scrollbar-thumb {
  background: rgba(236, 228, 214, 0.16);
  border-radius: 3px;
}

.home-bg {
  position: absolute;
  inset: 0 0 auto 0;
  height: 360px;
  pointer-events: none;
  background: radial-gradient(ellipse 90% 70% at 50% 0%, rgba(214, 180, 124, 0.08), transparent 72%);
}

.home-inner {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 440px;
  margin: 0 auto;
  padding: calc(16px + env(safe-area-inset-top)) 16px calc(32px + env(safe-area-inset-bottom));
}

.hero {
  padding: 4px 4px 16px;
}

.hero-eyebrow {
  margin: 0;
  font-size: 12px;
  font-weight: 500;
  color: var(--accent);
}

.hero h1 {
  margin: 4px 0 6px;
  font-family: var(--font-serif);
  font-size: 26px;
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: 0.01em;
  color: var(--text);
}

.hero-sub {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--text-2);
}

.card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  padding: 18px 16px;
}

.owned-card {
  padding: 20px 18px;
}
.owned-head {
  display: flex;
  align-items: center;
  gap: 14px;
}
.owned-topper {
  width: 56px;
  height: 56px;
  border-radius: 14px;
  background: var(--surface-2);
  border: 1px solid var(--line-strong);
  display: grid;
  place-items: center;
  flex: none;
}
.owned-topper img {
  width: 38px;
  height: 38px;
  object-fit: contain;
}
.owned-info {
  min-width: 0;
}
.owned-eyebrow {
  margin: 0 0 3px;
  font-size: 12px;
  color: var(--accent);
}
.owned-name {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 19px;
  font-weight: 600;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.owned-code {
  margin: 3px 0 0;
  font-size: 13px;
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
}
.owned-hint {
  margin: 14px 0 16px;
  font-size: 13px;
  line-height: 1.55;
  color: var(--text-3);
}
.owned-cta {
  text-decoration: none;
}
.owned-extra {
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}
.owned-extra-label {
  margin: 0 0 8px;
  font-size: 12px;
  color: var(--text-3);
}

.my-card {
  margin-bottom: 14px;
}

.card-label {
  margin: 0 0 14px;
  font-family: var(--font-serif);
  font-size: 16px;
  font-weight: 600;
  color: var(--text);
}

.my-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.my-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 46px;
  padding: 10px 14px;
  border-radius: 12px;
  background: var(--surface-2);
  border: 1px solid var(--line);
  text-decoration: none;
  color: var(--text);
  transition: transform 0.15s ease, opacity 0.15s ease;
}

.my-chip:active {
  transform: scale(0.99);
  opacity: 0.85;
}

.my-chip-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.my-chip-code {
  flex: none;
  font-size: 13px;
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
}

.two-col {
  display: grid;
  grid-template-columns: 1.12fr 0.88fr;
  gap: 10px;
}
.col-field {
  min-width: 0;
}
.col-field .field-label {
  margin-top: 0;
}

.field-label {
  display: block;
  margin: 13px 0 7px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2);
}

.card-label + .field-label {
  margin-top: 0;
}

.field-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 13px 0 7px;
}

.field-row .field-label {
  margin: 0;
}

.opt {
  margin-left: 6px;
  font-size: 12px;
  font-weight: 400;
  color: var(--text-3);
}

.counter {
  font-size: 12px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.input {
  display: block;
  width: 100%;
  min-height: 46px;
  padding: 11px 14px;
  border-radius: 12px;
  background: var(--surface-2);
  border: 1px solid var(--line-strong);
  font-size: 16px;
  color: var(--text);
  transition: border-color 0.16s ease;
}

.input:focus {
  border-color: var(--accent);
}

.code-input {
  letter-spacing: 0.1em;
  font-variant-numeric: tabular-nums;
}

.code-input::placeholder {
  letter-spacing: normal;
}

.prompt-input {
  resize: none;
  line-height: 1.5;
  min-height: 58px;
}

.field-hint {
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 1.45;
  color: var(--text-3);
}

.topper-row {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 2px 2px 4px;
  margin: 0 -2px;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
}
.topper-row::-webkit-scrollbar {
  display: none;
}

.topper-pick {
  flex: 0 0 62px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 66px;
  padding: 7px 4px;
  border-radius: 12px;
  background: var(--surface-2);
  border: 1.5px solid var(--line);
  transition: transform 0.15s ease, opacity 0.15s ease;
}

.topper-pick:active {
  transform: scale(0.97);
}

.topper-pick.active {
  background: var(--accent-soft);
  border-color: var(--accent);
}

.topper-img {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
}

.topper-img img {
  width: 30px;
  height: 30px;
  object-fit: contain;
  display: block;
}

.topper-name {
  max-width: 100%;
  font-size: 11px;
  line-height: 1.2;
  color: var(--text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.topper-pick.active .topper-name {
  color: var(--accent);
  font-weight: 500;
}

.theme-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.theme-pick {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 5px;
  min-height: 72px;
  padding: 5px;
  border-radius: 12px;
  background: var(--surface-2);
  border: 1.5px solid var(--line);
  transition: transform 0.15s ease, opacity 0.15s ease;
}

.theme-pick:active {
  transform: scale(0.98);
}

.theme-pick.active {
  background: var(--accent-soft);
  border-color: var(--accent);
}

.theme-img {
  display: block;
  width: 100%;
  height: 42px;
  border-radius: 8px;
  background-color: var(--bg);
  background-size: cover;
  background-position: center bottom;
  border: 1px solid var(--line);
}

.theme-name {
  font-size: 12px;
  line-height: 1.3;
  color: var(--text-2);
  text-align: center;
  padding-bottom: 2px;
}

.theme-pick.active .theme-name {
  color: var(--accent);
  font-weight: 500;
}

.preset-row {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 8px 2px 2px;
  margin: 0 -2px;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
}

.preset-row::-webkit-scrollbar {
  display: none;
}

.preset-chip {
  flex: none;
  min-height: 36px;
  padding: 0 12px;
  border-radius: 10px;
  background: var(--surface-2);
  border: 1.5px solid var(--line);
  color: var(--text-2);
  font-size: 13px;
  white-space: nowrap;
  transition: transform 0.15s ease, opacity 0.15s ease;
}

.preset-chip:active,
.preset-chip.active {
  background: var(--accent-soft);
  border-color: var(--accent);
  color: var(--accent);
  transform: scale(0.98);
}

.primary-btn {
  margin-top: 14px;
}

.btn-spinner {
  width: 15px;
  height: 15px;
  border-radius: 50%;
  border: 2px solid rgba(22, 28, 40, 0.24);
  border-top-color: var(--on-paper);
  animation: home-spin 0.75s linear infinite;
}

@keyframes home-spin {
  to {
    transform: rotate(360deg);
  }
}

.or {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 16px 4px;
  font-size: 12px;
  color: var(--text-3);
}

.or::before,
.or::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--line);
}

.jump-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.jump-input {
  flex: 1;
  min-width: 0;
  height: 48px;
  letter-spacing: 0.1em;
  font-variant-numeric: tabular-nums;
}

.jump-input::placeholder {
  letter-spacing: normal;
}

.ghost-btn {
  flex: none;
  white-space: nowrap;
}

.foot {
  padding: 20px 8px 4px;
  text-align: center;
}

.foot p {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-3);
}
</style>

