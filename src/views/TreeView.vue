<template>
  <div class="viewport">
    <div ref="stageRef" class="stage" :style="{ '--u': `${u}px` }">
      <!-- 图层 1：冬夜背景 + Canvas 飘雪 -->
      <img class="layer-bg" src="/art/bg.svg" alt="" draggable="false" />
      <SnowCanvas />

      <div class="frame">
        <!-- 图层 2 / 3：雪松树身 + 树顶挂件（相对树身容器定位，适配任意全面屏比例） -->
        <div class="tree-zone">
          <img class="layer-tree" src="/tree.png" alt="" draggable="false" />
          <img class="layer-topper" :src="topper.art" alt="" draggable="false" />

          <!-- 20 个树身槽位 -->
          <template v-if="ready">
            <button
              v-for="slot in SLOTS"
              :key="slot.index"
              type="button"
              class="slot"
              :style="{ left: `${slot.xt}%`, top: `${slot.yt}%` }"
              :aria-label="msgAt(slot.index) ? `${msgAt(slot.index).senderName}${msgAt(slot.index).public ? '的公开祝福' : '挂的祝福'}` : `第 ${slot.index + 1} 个空位，挂个祝福`"
              @click="onSlotClick(slot)"
            >
              <template v-if="msgAt(slot.index)">
                <span class="occupant">
                  <img :src="getOrnament(msgAt(slot.index).ornamentType).art" alt="" draggable="false" />
                  <span v-if="msgAt(slot.index).public" class="occupant-pub" title="公开祝福" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z" />
                      <circle cx="12" cy="12" r="2.6" />
                    </svg>
                  </span>
                </span>
                <span class="occupant-name">{{ msgAt(slot.index).senderName }}</span>
              </template>
              <span v-else class="slot-empty"><span class="slot-plus">+</span></span>
            </button>
          </template>
        </div>

        <!-- 图层 4：交互层 -->
        <button class="pill-send" type="button" @click="openSendModal">
        <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="8" width="18" height="13" rx="2" />
          <path d="M12 8v13M3 12h18" />
          <path d="M12 8c-2.5 0-4.5-1.5-4.5-3S10 2.5 12 8zM12 8c2.5 0 4.5-1.5 4.5-3S14 2.5 12 8z" />
        </svg>
        送祝福
      </button>

      <button class="owner-cap" type="button" @click="openOwnerPanel">
        <span class="owner-avatar">{{ avatarChar }}</span>
        <span class="owner-text">
          <span class="owner-name">{{ tree.ownerName || '圣诞树' }}</span>
          <span class="owner-sub">的圣诞树</span>
        </span>
      </button>

      <button class="menu-btn" type="button" aria-label="更多" @click="menuVisible = true">
        <span></span><span></span><span></span>
      </button>

      <div class="title">
        <h1>来给我的圣诞树<br />挂个祝福吧</h1>
        <div class="lock-pill">
          <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <rect x="5" y="11" width="14" height="10" rx="2.5" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
          平安夜 20:00 一起拆开
        </div>
      </div>

      <!-- 底部操作区：树主 / 访客两套入口 -->
      <div v-if="ready" class="bottom">
        <!-- 树主：主按钮生成海报 -->
        <button v-if="isOwner" class="poster-btn" type="button" @click="posterVisible = true">
          <svg viewBox="0 0 24 24" width="1.05em" height="1.05em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="4" width="18" height="16" rx="2.5" />
            <circle cx="8.5" cy="9.5" r="1.6" />
            <path d="M21 15l-5-5-8 8" />
          </svg>
          生成分享海报
        </button>
        <!-- 访客：主按钮直接挂祝福 -->
        <button v-else class="poster-btn" type="button" @click="guestGreet">
          <svg viewBox="0 0 24 24" width="1.05em" height="1.05em" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="8" width="18" height="13" rx="2" />
            <path d="M12 8v13M3 12h18" />
            <path d="M12 8c-2.5 0-4.5-1.5-4.5-3S10 2.5 12 8zM12 8c2.5 0 4.5-1.5 4.5-3S14 2.5 12 8z" />
          </svg>
          给 TA 挂个祝福
        </button>
        <div class="sub-actions">
          <template v-if="isOwner">
            <button class="sub-btn" type="button" @click="lettersVisible = true">
              <span class="dot"></span>
              {{ unlockedNow ? `拆信 · 已挂 ${messages.length}/${slotCount}` : `拆信 · ${countdownShort}` }}
            </button>
            <button class="sub-btn" type="button" @click="openTopperModal">换树顶</button>
            <button class="sub-btn" type="button" @click="openPasscodeModal">管理口令</button>
          </template>
          <template v-else>
            <router-link class="sub-btn" to="/">我也要种一棵树</router-link>
            <button class="sub-btn" type="button" @click="posterVisible = true">生成海报</button>
          </template>
        </div>
      </div>

      <!-- 加载中 / 加载失败 -->
      <div v-if="loading && !ready" class="stage-mask">
        <span class="mask-spinner"></span>
        <p>正在布置圣诞树…</p>
      </div>
      <div v-else-if="loadError" class="stage-mask">
        <p class="mask-emoji">🎄</p>
        <p>{{ loadError }}</p>
        <button class="mask-btn" type="button" @click="router.push('/')">回首页</button>
      </div>
      </div>
    </div>

    <!-- 写祝福抽屉 -->
    <WriteSheet
      v-model="writeVisible"
      :slot-index="writeSlot"
      :max-length="maxLength"
      :submitting="submitting"
      @submit="submitMessage"
    />

    <!-- 树主拆信面板 -->
    <LettersSheet
      :visible="lettersVisible"
      :messages="messages"
      :unlocked="unlockedNow && isOwner"
      :countdown-text="countdown.text"
      @close="lettersVisible = false"
      @delete="deleteMessage"
    />

    <!-- 海报弹窗 -->
    <PosterModal :visible="posterVisible" :tree="tree" :messages="messages" @close="posterVisible = false" />

    <!-- 送祝福：输入 6 位树号 -->
    <teleport to="body">
      <transition name="fade">
        <div v-if="sendModalVisible" class="modal-mask" @click.self="sendModalVisible = false">
          <div class="modal-card">
            <p class="modal-eyebrow">送祝福</p>
            <h3 class="modal-title">去好友的圣诞树</h3>
            <p class="modal-desc">输入 TA 的 6 位树号，直达挂件</p>
            <input
              v-model="jumpCode"
              class="modal-input code-input"
              type="tel"
              inputmode="numeric"
              pattern="[0-9]*"
              maxlength="6"
              placeholder="6 位树号"
              @input="onJumpCodeInput"
              @keyup.enter="goByCode"
            />
            <button class="modal-primary" type="button" @click="goByCode">去找这棵树</button>
            <button class="modal-ghost" type="button" @click="sendModalVisible = false">取消</button>
          </div>
        </div>
      </transition>

      <!-- 口令找回管理权 -->
      <transition name="fade">
        <div v-if="verifyVisible" class="modal-mask" @click.self="verifyVisible = false">
          <div class="modal-card">
            <p class="modal-eyebrow">树主入口</p>
            <h3 class="modal-title">用口令找回管理权</h3>
            <p class="modal-desc">输入建树时设置的 4~6 位数字口令</p>
            <input
              v-model="verifyCode"
              class="modal-input code-input"
              type="tel"
              inputmode="numeric"
              maxlength="6"
              placeholder="数字口令"
              @input="onVerifyCodeInput"
              @keyup.enter="submitVerify"
            />
            <p v-if="verifyError" class="modal-error">{{ verifyError }}</p>
            <button class="modal-primary" type="button" :disabled="verifying" @click="submitVerify">
              {{ verifying ? '校验中…' : '确认找回' }}
            </button>
            <button class="modal-ghost" type="button" @click="verifyVisible = false">取消</button>
          </div>
        </div>
      </transition>

      <!-- 换树顶 -->
      <transition name="fade">
        <div v-if="topperVisible" class="modal-mask" @click.self="topperVisible = false">
          <div class="modal-card">
            <p class="modal-eyebrow">树主专属</p>
            <h3 class="modal-title">换一个树顶挂件</h3>
            <div class="topper-grid">
              <button
                v-for="t in TOPPERS"
                :key="t.id"
                type="button"
                class="topper-opt"
                :class="{ active: topperDraft === t.id }"
                @click="topperDraft = t.id"
              >
                <img :src="t.art" :alt="t.name" />
                <span>{{ t.name }}</span>
              </button>
            </div>
            <button class="modal-primary" type="button" :disabled="savingTopper" @click="saveTopper">
              {{ savingTopper ? '保存中…' : '保存树顶' }}
            </button>
            <button class="modal-ghost" type="button" @click="topperVisible = false">取消</button>
          </div>
        </div>
      </transition>

      <!-- 公开祝福预览（任何人可看） -->
      <transition name="fade">
        <div v-if="viewMessage" class="modal-mask" @click.self="viewMessage = null">
          <div class="modal-card pub-card">
            <div class="pub-head">
              <span class="pub-orn">
                <img :src="getOrnament(viewMessage.ornamentType).art" alt="" />
              </span>
              <div class="pub-meta">
                <p class="pub-name">
                  {{ viewMessage.senderName }}
                  <span class="pub-tag">公开祝福</span>
                </p>
                <p class="pub-time">{{ formatDateTime(viewMessage.createdAt) }}</p>
              </div>
            </div>
            <p v-if="viewMessage.content" class="pub-content">{{ viewMessage.content }}</p>
            <div v-if="viewMessage.images && viewMessage.images.length" class="pub-imgs">
              <img v-for="src in viewMessage.images" :key="src" :src="src" alt="祝福配图" loading="lazy" />
            </div>
            <button class="modal-ghost pub-close" type="button" @click="viewMessage = null">关闭</button>
          </div>
        </div>
      </transition>

      <!-- 管理口令 -->
      <transition name="fade">
        <div v-if="passcodeVisible" class="modal-mask" @click.self="passcodeVisible = false">
          <div class="modal-card">
            <p class="modal-eyebrow">树主专属</p>
            <h3 class="modal-title">管理口令</h3>
            <p class="modal-desc">
              这棵树的树号是 <strong style="color: var(--warm)">{{ tree.treeCode }}</strong>。<br />
              换手机或清微信缓存后，用 4~6 位数字口令找回管理权。
            </p>
            <input
              v-model="newPasscode"
              class="modal-input code-input"
              type="tel"
              inputmode="numeric"
              maxlength="6"
              placeholder="输入新口令（不改就留空）"
              @input="onNewPasscodeInput"
            />
            <p v-if="passcodeError" class="modal-error">{{ passcodeError }}</p>
            <button class="modal-primary" type="button" :disabled="savingPasscode" @click="savePasscode">
              {{ savingPasscode ? '保存中…' : '修改口令' }}
            </button>
            <button class="modal-ghost" type="button" @click="passcodeVisible = false">取消</button>
          </div>
        </div>
      </transition>

      <!-- 更多菜单 -->
      <transition name="fade">
        <div v-if="menuVisible" class="modal-mask menu-mask" @click.self="menuVisible = false">
          <div class="menu-sheet">
            <div class="menu-handle"></div>
            <p class="menu-title">{{ tree.ownerName }} 的圣诞树 · 树号 {{ tree.treeCode }}</p>
            <button class="menu-item" type="button" @click="copyText(tree.treeCode, '树号已复制')">
              <span>复制树号</span><span class="menu-hint">{{ tree.treeCode }}</span>
            </button>
            <button class="menu-item" type="button" @click="copyText(pageUrl, '链接已复制，去微信粘贴给好友吧')">
              <span>复制这棵树的链接</span><span class="menu-hint">发微信</span>
            </button>
            <button v-if="!isOwner" class="menu-item" type="button" @click="openVerifyModal">
              <span>我是树主 · 用口令找回管理权</span><span class="menu-hint">换设备</span>
            </button>
            <button v-if="isOwner" class="menu-item" type="button" @click="openTopperModal">
              <span>换一个树顶挂件</span><span class="menu-hint">{{ topper.name }}</span>
            </button>
            <button v-if="isOwner" class="menu-item" type="button" @click="openPasscodeModal">
              <span>管理口令</span><span class="menu-hint">换设备找回</span>
            </button>
            <button class="menu-item" type="button" @click="onToggleMusic">
              <span>背景音乐</span><span class="menu-hint">{{ musicOn ? '已开启 ♪' : '已关闭' }}</span>
            </button>
            <button class="menu-item" type="button" @click="goHome">
              <span>我也要种一棵圣诞树</span><span class="menu-hint">去首页</span>
            </button>
            <button class="menu-close" type="button" @click="menuVisible = false">关 闭</button>
          </div>
        </div>
      </transition>
    </teleport>

    <ToastHost />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import SnowCanvas from '../components/SnowCanvas.vue';
import ToastHost from '../components/ToastHost.vue';
import WriteSheet from '../components/WriteSheet.vue';
import LettersSheet from '../components/LettersSheet.vue';
import PosterModal from '../components/PosterModal.vue';
import { api } from '../lib/api.js';
import { TOPPERS, getOrnament, getTopper } from '../lib/ornaments.js';
import { SLOTS } from '../lib/slots.js';
import {
  getOwnerToken,
  removeOwnerToken,
  saveOwnerToken,
  setVerifiedFlag,
} from '../lib/store.js';
import { formatCountdown, formatDateTime } from '../lib/time.js';
import { showToast } from '../lib/toast.js';
import { isMusicPlaying, startMusic, stopMusic, toggleMusic } from '../lib/music.js';

const route = useRoute();
const router = useRouter();

const code = computed(() => String(route.params.code || ''));

/* ---------------- 舞台等比缩放：--u = 舞台宽度 / 750 ---------------- */
const stageRef = ref(null);
const u = ref(0.5);
let resizeObserver = null;

function updateScale() {
  const el = stageRef.value;
  if (!el) return;
  // 以 750x1334 逻辑画布为基准：正常手机竖屏按宽度铺满，矮屏/横屏按高度收缩避免压到按钮
  u.value = Math.min(el.clientWidth / 750, el.clientHeight / 1334);
}

/* ---------------- 数据状态 ---------------- */
const loading = ref(true);
const loadError = ref('');
const tree = ref({ treeCode: code.value, ownerName: '', topperType: 'snowman' });
const messages = ref([]);
const isOwner = ref(false);
const serverUnlocked = ref(false);
const unlockTime = ref('');
const maxLength = ref(2000);
const slotCount = ref(15);
let serverOffset = 0;
const ready = computed(() => !loadError.value && Boolean(tree.value.ownerName));

const topper = computed(() => getTopper(tree.value.topperType));
const avatarChar = computed(() => (tree.value.ownerName || '圣').slice(0, 1));

/* ---------------- 服务端时间 + 倒计时 ---------------- */
const nowMs = ref(Date.now());
const unlockAtMs = computed(() => new Date(unlockTime.value || Date.now()).getTime());
const serverNow = computed(() => nowMs.value + serverOffset);
const unlockedNow = computed(() => Boolean(unlockTime.value) && serverNow.value >= unlockAtMs.value);
const countdown = computed(() => formatCountdown(unlockAtMs.value - serverNow.value));
const countdownShort = computed(() => {
  const c = countdown.value;
  if (c.days > 0) return `还有 ${c.days} 天`;
  if (c.hours > 0) return `还有 ${c.hours} 小时`;
  return `还有 ${c.minutes} 分`;
});

/* ---------------- 拉取树数据 ---------------- */
let pollTimer = 0;
let abortController = null;

async function load(silent = false) {
  if (!silent) {
    loading.value = true;
    loadError.value = '';
  }
  abortController?.abort();
  abortController = new AbortController();
  const token = getOwnerToken(code.value);
  try {
    const data = await api.getTree(code.value, token, abortController.signal);
    tree.value = data.tree;
    messages.value = data.messages || [];
    isOwner.value = Boolean(data.isOwner);
    serverUnlocked.value = Boolean(data.unlocked);
    unlockTime.value = data.unlockTime;
    if (data.maxContentLength) maxLength.value = data.maxContentLength;
    if (data.slotCount) slotCount.value = data.slotCount;
    if (data.serverTime) serverOffset = new Date(data.serverTime).getTime() - Date.now();
    // 本机存的 token 已失效（比如树被重建），清掉避免反复携带
    if (token && !data.isOwner) removeOwnerToken(code.value);
    loadError.value = '';
  } catch (err) {
    if (err?.name === 'AbortError') return;
    if (!silent) {
      loadError.value = err?.message || '加载失败，请稍后再试';
    }
  } finally {
    if (!silent) loading.value = false;
  }
}

const msgMap = computed(() => {
  const map = new Map();
  for (const m of messages.value) map.set(m.slotIndex, m);
  return map;
});
function msgAt(index) {
  return msgMap.value.get(index) || null;
}

/* ---------------- 挂祝福 ---------------- */
const writeVisible = ref(false);
const writeSlot = ref(0);
const submitting = ref(false);

// 访客主按钮：自动选中第一个空槽位并拉起写祝福抽屉
function guestGreet() {
  const empty = SLOTS.find((s) => !msgMap.value.has(s.index));
  if (!empty) {
    showToast('树上的位置都挂满啦，等树主再种一棵吧');
    return;
  }
  writeSlot.value = empty.index;
  writeVisible.value = true;
}

const viewMessage = ref(null);

function onSlotClick(slot) {
  const existing = msgAt(slot.index);
  if (existing) {
    // 树主到点后统一进拆信面板
    if (isOwner.value && unlockedNow.value) {
      lettersVisible.value = true;
      return;
    }
    // 公开祝福：任何访客都可以直接点开查看
    if (existing.public) {
      viewMessage.value = existing;
      return;
    }
    if (isOwner.value) {
      showToast('祝福还锁着，平安夜 20:00 一起拆开');
    } else if (existing.anonymous) {
      showToast('有人给树主留了一句悄悄话，平安夜 20:00 一起拆开');
    } else {
      showToast(`「${existing.senderName}」给树主留了一句悄悄话，平安夜 20:00 一起拆开`);
    }
    return;
  }
  writeSlot.value = slot.index;
  writeVisible.value = true;
}

async function submitMessage(payload) {
  if (submitting.value) return;
  submitting.value = true;
  try {
    const files = payload.imageFiles || [];
    const images = [];
    for (const file of files) {
      const uploaded = await api.uploadImage(code.value, file);
      images.push(uploaded.url);
    }
    await api.postMessage(code.value, {
      slotIndex: payload.slotIndex,
      senderName: payload.senderName,
      anonymous: payload.anonymous,
      public: payload.public,
      ornamentType: payload.ornamentType,
      content: payload.content,
      images,
    });
    writeVisible.value = false;
    if (payload.public) {
      showToast('挂好啦！这条公开祝福大家现在就能点开看');
    } else if (payload.anonymous) {
      showToast('已匿名挂好啦！平安夜 20:00 树主就能拆开');
    } else {
      showToast('挂好啦！平安夜 20:00 树主就能拆开');
    }
    await load(true);
  } catch (err) {
    showToast(err?.message || '挂祝福失败，请再试一次');
    if (err?.status === 409 || err?.status === 404) {
      writeVisible.value = false;
      await load(true);
    }
  } finally {
    submitting.value = false;
  }
}

/* ---------------- 拆信 / 删除 ---------------- */
const lettersVisible = ref(false);

async function deleteMessage(id) {
  try {
    await api.deleteMessage(code.value, id, getOwnerToken(code.value));
    showToast('已经把这个挂件拆下来啦');
    await load(true);
  } catch (err) {
    showToast(err?.message || '拆卸失败，请稍后再试');
  }
}

/* ---------------- 海报 ---------------- */
const posterVisible = ref(false);

/* ---------------- 送祝福弹窗 ---------------- */
const sendModalVisible = ref(false);
const jumpCode = ref('');

function openSendModal() {
  jumpCode.value = '';
  sendModalVisible.value = true;
}
function onJumpCodeInput(e) {
  jumpCode.value = String(e.target.value || '').replace(/\D/g, '').slice(0, 6);
}
function goByCode() {
  const target = jumpCode.value.trim();
  if (!/^\d{6}$/.test(target)) {
    showToast('树号是 6 位数字哦');
    return;
  }
  if (target === code.value) {
    showToast('你已经在这棵树的页面啦');
    sendModalVisible.value = false;
    return;
  }
  sendModalVisible.value = false;
  router.push(`/t/${target}`);
}

/* ---------------- 树主找回 ---------------- */
const verifyVisible = ref(false);
const verifyCode = ref('');
const verifyError = ref('');
const verifying = ref(false);

function openVerifyModal() {
  menuVisible.value = false;
  verifyCode.value = '';
  verifyError.value = '';
  verifyVisible.value = true;
}
function onVerifyCodeInput(e) {
  verifyCode.value = String(e.target.value || '').replace(/\D/g, '').slice(0, 6);
  verifyError.value = '';
}
async function submitVerify() {
  if (verifying.value) return;
  if (!/^\d{4,6}$/.test(verifyCode.value)) {
    verifyError.value = '口令是 4~6 位数字';
    return;
  }
  verifying.value = true;
  verifyError.value = '';
  try {
    const data = await api.verifyOwner(code.value, verifyCode.value);
    saveOwnerToken(code.value, data.ownerToken);
    setVerifiedFlag(code.value);
    verifyVisible.value = false;
    showToast('找回成功，这是你的树啦');
    await load(true);
    if (unlockedNow.value) lettersVisible.value = true;
  } catch (err) {
    verifyError.value = err?.message || '校验失败，请稍后再试';
  } finally {
    verifying.value = false;
  }
}

/* ---------------- 树主：换树顶 ---------------- */
const topperVisible = ref(false);
const topperDraft = ref('snowman');
const savingTopper = ref(false);

function openTopperModal() {
  menuVisible.value = false;
  topperDraft.value = tree.value.topperType || 'snowman';
  topperVisible.value = true;
}

async function saveTopper() {
  if (savingTopper.value) return;
  savingTopper.value = true;
  try {
    const data = await api.updateTree(code.value, { topperType: topperDraft.value }, getOwnerToken(code.value));
    tree.value = { ...tree.value, ...data.tree };
    topperVisible.value = false;
    showToast('树顶已经换好啦');
  } catch (err) {
    showToast(err?.message || '保存失败，请稍后再试');
  } finally {
    savingTopper.value = false;
  }
}

/* ---------------- 树主：管理口令 ---------------- */
const passcodeVisible = ref(false);
const newPasscode = ref('');
const passcodeError = ref('');
const savingPasscode = ref(false);

function openPasscodeModal() {
  menuVisible.value = false;
  newPasscode.value = '';
  passcodeError.value = '';
  passcodeVisible.value = true;
}
function onNewPasscodeInput(e) {
  newPasscode.value = String(e.target.value || '').replace(/\D/g, '').slice(0, 6);
  passcodeError.value = '';
}
async function savePasscode() {
  if (savingPasscode.value) return;
  if (!/^\d{4,6}$/.test(newPasscode.value)) {
    passcodeError.value = '口令需为 4~6 位数字';
    return;
  }
  savingPasscode.value = true;
  passcodeError.value = '';
  try {
    await api.updateTree(code.value, { passcode: newPasscode.value }, getOwnerToken(code.value));
    passcodeVisible.value = false;
    showToast('口令已更新，请牢记新口令');
  } catch (err) {
    passcodeError.value = err?.message || '修改失败，请稍后再试';
  } finally {
    savingPasscode.value = false;
  }
}

/* ---------------- 更多菜单 / 复制 / 音乐 ---------------- */
const menuVisible = ref(false);
const musicOn = ref(false);
const pageUrl = computed(() => `${window.location.origin}/t/${code.value}`);

function openOwnerPanel() {
  menuVisible.value = true;
}

async function copyText(text, okMsg) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    showToast(okMsg);
  } catch {
    showToast(`复制失败，请手动复制：${text}`);
  }
  menuVisible.value = false;
}

function onToggleMusic() {
  if (musicOn.value) {
    stopMusic();
    musicOn.value = false;
  } else {
    musicOn.value = startMusic();
  }
  try {
    localStorage.setItem('deco_music', musicOn.value ? 'on' : 'off');
  } catch {
    /* 忽略 */
  }
}

let firstGestureHandler = null;
function armMusic() {
  let pref = 'on';
  try {
    pref = localStorage.getItem('deco_music') || 'on';
  } catch {
    pref = 'on';
  }
  if (pref === 'off') return;

  const start = () => {
    if (isMusicPlaying()) return;
    if (startMusic()) musicOn.value = true;
    document.removeEventListener('pointerdown', start);
    document.removeEventListener('touchstart', start);
  };
  firstGestureHandler = start;
  document.addEventListener('pointerdown', start, { passive: true });
  document.addEventListener('touchstart', start, { passive: true });

  // 微信内置浏览器：WeixinJSBridgeReady 时机尝试启动，未成功则等首次触摸
  const onBridge = () => {
    if (startMusic()) musicOn.value = true;
  };
  if (window.WeixinJSBridge) {
    setTimeout(onBridge, 300);
  } else {
    document.addEventListener('WeixinJSBridgeReady', onBridge, { once: true });
  }
}

function goHome() {
  menuVisible.value = false;
  router.push('/');
}

/* ---------------- 生命周期 ---------------- */
let tickTimer = 0;

async function init() {
  await load();
}

onMounted(() => {
  updateScale();
  resizeObserver = new ResizeObserver(updateScale);
  if (stageRef.value) resizeObserver.observe(stageRef.value);
  init();
  tickTimer = setInterval(() => {
    nowMs.value = Date.now();
  }, 1000);
  pollTimer = setInterval(() => {
    if (!document.hidden && ready.value) load(true);
  }, 20000);
  armMusic();
});

onBeforeUnmount(() => {
  clearInterval(tickTimer);
  clearInterval(pollTimer);
  resizeObserver?.disconnect();
  abortController?.abort();
  stopMusic();
  if (firstGestureHandler) {
    document.removeEventListener('pointerdown', firstGestureHandler);
    document.removeEventListener('touchstart', firstGestureHandler);
  }
});

watch(
  () => route.params.code,
  (next, prev) => {
    if (next && next !== prev) {
      isOwner.value = false;
      messages.value = [];
      unlockTime.value = '';
      load();
    }
  }
);

// 到点自动拉一次完整内容（树主端）
watch(unlockedNow, (val, old) => {
  if (val && !old && isOwner.value) load(true);
});

// 在窗口重新可见时静默刷新
const onVisible = () => {
  if (!document.hidden) load(true);
};
document.addEventListener('visibilitychange', onVisible);
onBeforeUnmount(() => document.removeEventListener('visibilitychange', onVisible));
</script>

<style scoped>
.viewport {
  width: 100%;
  height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #030916;
  overflow: hidden;
}

.stage {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #071637;
  user-select: none;
  touch-action: manipulation;
}

@media (min-width: 560px) and (min-height: 680px) {
  .stage {
    width: min(430px, calc(100dvh * 9 / 16));
    height: auto;
    aspect-ratio: 9 / 16;
    border-radius: 30px;
    box-shadow: 0 30px 90px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.08);
  }
}

.layer-bg {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  z-index: 1;
}

/* 居中逻辑画布：宽度恒为 750u，高度撑满舞台 */
.frame {
  position: absolute;
  left: 50%;
  top: 0;
  width: calc(var(--u) * 750);
  height: 100%;
  transform: translateX(-50%);
  z-index: 3;
}

/* 树身容器：tree.png 原始比例 2873x4096，对应 750x1334 画布中的 505x720（122.5..627.5 / 420..1140） */
.tree-zone {
  position: absolute;
  left: 50%;
  top: calc(var(--u) * 420);
  width: calc(var(--u) * 505);
  height: calc(var(--u) * 720);
  transform: translateX(-50%);
  z-index: 3;
}

.layer-tree {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  z-index: 3;
  pointer-events: none;
  filter: drop-shadow(0 0 calc(var(--u) * 28) rgba(255, 196, 96, 0.16));
}

.layer-topper {
  position: absolute;
  left: 50%;
  top: calc(var(--u) * -22);
  width: 26%;
  height: auto;
  transform: translateX(-50%);
  z-index: 4;
  pointer-events: none;
  animation: topper-float 4s ease-in-out infinite;
  filter: drop-shadow(0 0 calc(var(--u) * 14) rgba(255, 240, 200, 0.35));
}
@keyframes topper-float {
  0%,
  100% {
    transform: translate(-50%, 0);
  }
  50% {
    transform: translate(-50%, calc(var(--u) * -8));
  }
}

/* ---------- 顶部 ---------- */
.pill-send {
  position: absolute;
  left: calc(var(--u) * 26);
  top: calc(var(--u) * 36 + env(safe-area-inset-top) * 0.5);
  z-index: 10;
  height: calc(var(--u) * 58);
  padding: 0 calc(var(--u) * 22);
  border-radius: 999px;
  background: rgba(8, 22, 54, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.2);
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  display: flex;
  align-items: center;
  gap: calc(var(--u) * 8);
  color: var(--cream);
  font-size: calc(var(--u) * 22);
  letter-spacing: 0.02em;
  pointer-events: auto;
}
.pill-send:active {
  transform: scale(0.96);
}
.pill-send svg {
  color: var(--warm);
}

.owner-cap {
  position: absolute;
  left: 50%;
  top: calc(var(--u) * 36 + env(safe-area-inset-top) * 0.5);
  transform: translateX(-50%);
  z-index: 9;
  height: calc(var(--u) * 58);
  max-width: calc(var(--u) * 330);
  padding: 0 calc(var(--u) * 22) 0 calc(var(--u) * 7);
  border-radius: 999px;
  background: rgba(8, 22, 54, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.18);
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.25);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  display: flex;
  align-items: center;
  gap: calc(var(--u) * 10);
}
.owner-avatar {
  width: calc(var(--u) * 44);
  height: calc(var(--u) * 44);
  border-radius: 50%;
  flex: none;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, #ffe1a1, #f59a3a);
  color: #3a1d08;
  font-weight: 700;
  font-size: calc(var(--u) * 22);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.5);
}
.owner-text {
  display: flex;
  align-items: baseline;
  gap: calc(var(--u) * 4);
  min-width: 0;
  white-space: nowrap;
}
.owner-name {
  font-size: calc(var(--u) * 22);
  font-weight: 600;
  color: var(--cream);
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: calc(var(--u) * 150);
}
.owner-sub {
  font-size: calc(var(--u) * 18);
  color: rgba(255, 244, 220, 0.62);
}

.menu-btn {
  position: absolute;
  right: calc(var(--u) * 26);
  top: calc(var(--u) * 36 + env(safe-area-inset-top) * 0.5);
  z-index: 10;
  width: calc(var(--u) * 58);
  height: calc(var(--u) * 58);
  border-radius: 50%;
  background: rgba(8, 22, 54, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: calc(var(--u) * 4);
}
.menu-btn span {
  width: calc(var(--u) * 5);
  height: calc(var(--u) * 5);
  border-radius: 50%;
  background: var(--cream);
  opacity: 0.85;
}

/* ---------- 标题 ---------- */
.title {
  position: absolute;
  left: 0;
  top: calc(var(--u) * 122);
  width: 100%;
  z-index: 8;
  text-align: center;
  pointer-events: none;
}
.title h1 {
  margin: 0;
  font-family: var(--font-serif);
  font-weight: 700;
  font-size: calc(var(--u) * 48);
  line-height: calc(var(--u) * 60);
  letter-spacing: calc(var(--u) * 2);
  color: #fff4dc;
  text-shadow: 0 0 calc(var(--u) * 26) rgba(255, 207, 122, 0.55),
    0 0 calc(var(--u) * 60) rgba(255, 180, 80, 0.25), 0 calc(var(--u) * 2) calc(var(--u) * 4) rgba(3, 12, 32, 0.6);
}
.lock-pill {
  display: inline-flex;
  align-items: center;
  gap: calc(var(--u) * 8);
  margin-top: calc(var(--u) * 10);
  height: calc(var(--u) * 42);
  padding: 0 calc(var(--u) * 22);
  border-radius: 999px;
  background: rgba(6, 18, 44, 0.58);
  border: 1px solid rgba(255, 255, 255, 0.18);
  color: #ffe6b8;
  font-size: calc(var(--u) * 19);
  letter-spacing: 0.02em;
}

/* ---------- 槽位 ---------- */
.slot {
  position: absolute;
  transform: translate(-50%, -50%);
  z-index: 6;
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: auto;
}
.slot::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: max(100%, 44px);
  height: max(100%, 44px);
  transform: translate(-50%, -50%);
}

.slot-empty {
  width: calc(var(--u) * 56);
  height: calc(var(--u) * 56);
  border-radius: 50%;
  border: calc(var(--u) * 2.2) dashed rgba(255, 255, 255, 0.78);
  background: radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.16), rgba(255, 255, 255, 0.04));
  box-shadow: 0 0 calc(var(--u) * 20) rgba(255, 240, 200, 0.2), inset 0 0 calc(var(--u) * 14) rgba(255, 255, 255, 0.12);
  display: grid;
  place-items: center;
  animation: breathe 2.8s ease-in-out infinite;
}
.slot-plus {
  font-size: calc(var(--u) * 34);
  font-weight: 200;
  line-height: 1;
  color: rgba(255, 255, 255, 0.92);
  text-shadow: 0 0 calc(var(--u) * 12) rgba(255, 240, 200, 0.7);
  transform: translateY(calc(var(--u) * -2));
}
.slot:active .slot-empty {
  border-color: var(--warm);
  background: rgba(255, 207, 122, 0.22);
}

.occupant {
  position: relative;
  width: calc(var(--u) * 56);
  height: calc(var(--u) * 56);
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at 35% 28%, rgba(255, 244, 220, 0.4), rgba(255, 244, 220, 0.1) 70%);
  border: calc(var(--u) * 2) solid rgba(255, 225, 170, 0.78);
  box-shadow: 0 0 calc(var(--u) * 22) rgba(255, 207, 122, 0.45), inset 0 0 calc(var(--u) * 12) rgba(255, 240, 200, 0.25);
  animation: pop-in 0.42s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}
.occupant img {
  width: calc(var(--u) * 38);
  height: calc(var(--u) * 38);
  object-fit: contain;
  pointer-events: none;
}
.occupant-pub {
  position: absolute;
  right: calc(var(--u) * -4);
  top: calc(var(--u) * -4);
  width: calc(var(--u) * 22);
  height: calc(var(--u) * 22);
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, #ffe8b4, #f5a53f);
  color: #3a1d08;
  border: 1px solid rgba(255, 248, 230, 0.85);
  box-shadow: 0 calc(var(--u) * 2) calc(var(--u) * 8) rgba(0, 0, 0, 0.35);
  pointer-events: none;
}
.occupant-pub svg {
  width: calc(var(--u) * 13);
  height: calc(var(--u) * 13);
}
.occupant-name {
  position: absolute;
  top: calc(100% + var(--u) * 1);
  left: 50%;
  transform: translateX(-50%);
  max-width: calc(var(--u) * 110);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: calc(var(--u) * 1) calc(var(--u) * 7);
  border-radius: 999px;
  background: rgba(3, 10, 26, 0.42);
  border: 1px solid rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(2px);
  -webkit-backdrop-filter: blur(2px);
  font-size: calc(var(--u) * 17);
  line-height: 1.35;
  color: rgba(255, 248, 232, 0.96);
  text-shadow: 0 calc(var(--u) * 1) calc(var(--u) * 3) rgba(3, 12, 32, 0.85);
}

/* ---------- 底部 ---------- */
.bottom {
  position: absolute;
  left: 0;
  right: 0;
  bottom: calc(var(--u) * 26 + env(safe-area-inset-bottom));
  z-index: 12;
  padding: 0 calc(var(--u) * 44);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: calc(var(--u) * 14);
}
.poster-btn {
  width: 100%;
  height: calc(var(--u) * 84);
  border-radius: 999px;
  background: linear-gradient(135deg, #ffe8b4 0%, #ffc463 52%, #f59a3a 100%);
  color: #3a1d08;
  font-size: calc(var(--u) * 30);
  font-weight: 700;
  letter-spacing: 0.04em;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: calc(var(--u) * 12);
  box-shadow: 0 calc(var(--u) * 12) calc(var(--u) * 30) rgba(245, 154, 58, 0.4),
    inset 0 calc(var(--u) * 1.5) 0 rgba(255, 255, 255, 0.6);
  pointer-events: auto;
}
.poster-btn:active {
  transform: scale(0.98);
}
.sub-actions {
  display: flex;
  gap: calc(var(--u) * 14);
  justify-content: center;
  flex-wrap: wrap;
}
.sub-btn {
  height: calc(var(--u) * 56);
  padding: 0 calc(var(--u) * 24);
  border-radius: 999px;
  background: rgba(8, 22, 54, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  color: var(--cream);
  font-size: calc(var(--u) * 21);
  display: inline-flex;
  align-items: center;
  gap: calc(var(--u) * 8);
  text-decoration: none;
  pointer-events: auto;
}
.sub-btn .dot {
  width: calc(var(--u) * 8);
  height: calc(var(--u) * 8);
  border-radius: 50%;
  background: var(--warm);
  box-shadow: 0 0 calc(var(--u) * 8) var(--warm);
}

/* ---------- 遮罩 ---------- */
.stage-mask {
  position: absolute;
  inset: 0;
  z-index: 30;
  background: rgba(4, 11, 38, 0.78);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: calc(var(--u) * 14);
  text-align: center;
  padding: 0 calc(var(--u) * 60);
  font-size: calc(var(--u) * 24);
  color: var(--cream-dim);
}
.mask-spinner {
  width: calc(var(--u) * 44);
  height: calc(var(--u) * 44);
  border-radius: 50%;
  border: calc(var(--u) * 3) solid rgba(255, 207, 122, 0.25);
  border-top-color: var(--warm);
  animation: spin 0.9s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.mask-emoji {
  font-size: calc(var(--u) * 70);
  margin: 0;
}
.mask-btn {
  margin-top: calc(var(--u) * 8);
  height: calc(var(--u) * 64);
  padding: 0 calc(var(--u) * 40);
  border-radius: 999px;
  background: linear-gradient(135deg, #ffe1a1, #f59a3a);
  color: #3a1d08;
  font-size: calc(var(--u) * 24);
  font-weight: 700;
}
</style>

<style>
/* 弹层样式（非 scoped：teleport 到 body 的节点） */
.modal-mask {
  position: fixed;
  inset: 0;
  z-index: 140;
  background: rgba(2, 8, 24, 0.68);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
}
.topper-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 5px;
  margin: 14px 0 18px;
}
.topper-opt {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 7px 2px;
  min-width: 0;
  border-radius: 14px;
  border: 2px solid transparent;
  background: rgba(255, 255, 255, 0.06);
  transition: all 0.16s ease;
}
.topper-opt img {
  width: 38px;
  height: 38px;
  object-fit: contain;
}
.topper-opt span {
  font-size: 10px;
  white-space: nowrap;
  color: rgba(255, 244, 220, 0.68);
}
.topper-opt.active {
  border-color: var(--warm);
  background: rgba(255, 207, 122, 0.16);
  box-shadow: 0 0 16px rgba(255, 207, 122, 0.28);
}
.topper-opt.active span {
  color: var(--warm);
}

.modal-card {
  width: min(100%, 340px);
  border-radius: 24px;
  background: linear-gradient(180deg, #1a3765 0%, #0d2148 100%);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.6);
  padding: 24px 22px 20px;
  text-align: center;
  animation: pop-in 0.28s ease both;
}

/* 公开祝福预览卡 */
.pub-card {
  width: min(100%, 360px);
  max-height: 82dvh;
  overflow-y: auto;
  text-align: left;
  padding: 20px 20px 18px;
}
.pub-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}
.pub-orn {
  flex: none;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgba(255, 207, 122, 0.16);
  border: 1px solid rgba(255, 207, 122, 0.45);
}
.pub-orn img {
  width: 30px;
  height: 30px;
  object-fit: contain;
}
.pub-meta {
  min-width: 0;
}
.pub-name {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--cream);
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}
.pub-tag {
  font-size: 10px;
  font-weight: 500;
  padding: 2px 7px;
  border-radius: 999px;
  color: #3a1d08;
  background: linear-gradient(135deg, #ffe8b4, #f5a53f);
}
.pub-time {
  margin: 3px 0 0;
  font-size: 11px;
  color: rgba(255, 244, 220, 0.48);
}
.pub-content {
  margin: 0;
  font-size: 15px;
  line-height: 1.75;
  color: var(--cream);
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 46dvh;
  overflow-y: auto;
}
.pub-imgs {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  margin-top: 12px;
}
.pub-imgs img {
  width: 100%;
  aspect-ratio: 1 / 1;
  object-fit: cover;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.05);
}
.pub-close {
  margin-top: 16px;
  width: 100%;
  height: 42px;
  border-radius: 21px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: var(--cream-dim);
  font-size: 14px;
}
.modal-eyebrow {
  margin: 0 0 6px;
  font-size: 12px;
  letter-spacing: 0.12em;
  color: var(--warm);
}
.modal-title {
  margin: 0 0 6px;
  font-family: var(--font-serif);
  font-size: 22px;
  color: var(--cream);
}
.modal-desc {
  margin: 0 0 18px;
  font-size: 13px;
  color: rgba(255, 244, 220, 0.6);
}
.modal-input {
  width: 100%;
  height: 52px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.16);
  padding: 0 16px;
  font-size: 18px;
  color: var(--cream);
  margin-bottom: 14px;
}
.modal-input:focus {
  border-color: rgba(255, 207, 122, 0.75);
  background: rgba(255, 255, 255, 0.1);
}
.code-input {
  text-align: center;
  font-size: 28px;
  font-weight: 700;
  letter-spacing: 0.32em;
  text-indent: 0.32em;
  font-variant-numeric: tabular-nums;
}
.modal-primary {
  width: 100%;
  height: 48px;
  border-radius: 24px;
  background: linear-gradient(135deg, #ffe1a1 0%, #ffbe55 55%, #f59a3a 100%);
  color: #3a1d08;
  font-size: 16px;
  font-weight: 700;
  box-shadow: 0 10px 24px rgba(245, 154, 58, 0.32);
  margin-bottom: 10px;
}
.modal-primary:disabled {
  opacity: 0.55;
}
.modal-ghost {
  width: 100%;
  height: 42px;
  border-radius: 21px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: var(--cream-dim);
  font-size: 14px;
}
.modal-error {
  margin: -6px 0 12px;
  font-size: 13px;
  color: #ff9a8a;
}
.menu-mask {
  align-items: flex-end;
  padding: 0;
}
.menu-sheet {
  width: 100%;
  max-width: 520px;
  border-radius: 26px 26px 0 0;
  background: linear-gradient(180deg, #16305c 0%, #0c1f45 58%, #081733 100%);
  border-top: 1px solid rgba(255, 255, 255, 0.14);
  padding: 8px 18px calc(16px + env(safe-area-inset-bottom));
  animation: sheet-up 0.3s cubic-bezier(0.22, 0.9, 0.3, 1);
}
.menu-handle {
  width: 42px;
  height: 5px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.22);
  margin: 2px auto 12px;
}
.menu-title {
  margin: 0 6px 10px;
  font-size: 13px;
  color: rgba(255, 244, 220, 0.55);
}
.menu-item {
  width: 100%;
  height: 52px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 14px;
  border-radius: 14px;
  color: var(--cream);
  font-size: 15px;
  background: rgba(255, 255, 255, 0.04);
  margin-bottom: 8px;
}
.menu-item:active {
  background: rgba(255, 255, 255, 0.1);
}
.menu-hint {
  font-size: 12px;
  color: rgba(255, 244, 220, 0.45);
}
.menu-close {
  width: 100%;
  height: 46px;
  margin-top: 4px;
  border-radius: 23px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: var(--cream-dim);
  font-size: 15px;
}
</style>
