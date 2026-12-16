<template>
  <div class="viewport">
    <div
      ref="stageRef"
      class="stage"
      :class="[`theme-${theme.id}`, { 'is-full': litLevel >= 3, 'is-unlocked': unlockedNow }]"
      :style="{ '--u': `${u}px` }"
    >
      <!-- 图层 1：冬夜背景 + Canvas 飘雪 -->
      <img class="layer-bg" :src="theme.bg" alt="" draggable="false" />
      <SnowCanvas />
      <!-- 到点亮灯：随挂件数量逐层点亮；满 15 个触发流星 -->
      <div v-if="ready" class="lights" :data-level="litLevel" aria-hidden="true">
        <span v-for="(b, i) in LIGHTS" :key="i" class="bulb" :style="{ left: b[0] + '%', top: b[1] + '%' }"></span>
        <span v-if="litLevel >= 3" class="meteor"></span>
        <span v-if="litLevel >= 3" class="meteor m2"></span>
      </div>
      <Fireworks v-if="fireworksOn" @done="fireworksOn = false" />

      <div class="frame">
        <!-- 图层 2 / 3：雪松树身 + 树顶挂件（相对树身容器定位，适配任意全面屏比例） -->
        <div class="tree-zone">
          <img class="layer-tree" src="/tree.webp" alt="" draggable="false" />
          <img class="layer-topper" :src="topper.art" alt="" draggable="false" />

          <!-- 15 个树身槽位 -->
          <template v-if="ready">
            <button
              v-for="slot in SLOTS"
              :key="slot.index"
              type="button"
              class="slot"
              :style="{ left: `${slot.xt}%`, top: `${slot.yt}%` }"
              :aria-label="slotLabel(slot)"
              @click="onSlotClick(slot)"
            >
              <template v-if="msgAt(slot.index)">
                <span class="occupant">
                  <img :src="getOrnament(msgAt(slot.index).ornamentType).art" alt="" draggable="false" />
                  <span v-if="isReplied(msgAt(slot.index))" class="occupant-replied" title="TA 已拆开并回复了你"><img src="/emoji/o_loveletter.png" alt="" draggable="false" /></span>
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

      <div class="title" :class="{ 'has-prompt': tree.prompt }">
        <h1 v-if="tree.prompt">{{ tree.prompt }}</h1>
        <h1 v-else>来给我的圣诞树<br />挂个祝福吧</h1>
        <div class="lock-pill" :class="{ open: unlockedNow }">
          <svg v-if="!unlockedNow" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <rect x="5" y="11" width="14" height="10" rx="2.5" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
          <svg v-else viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <rect x="5" y="11" width="14" height="10" rx="2.5" />
            <path d="M8 11V8a4 4 0 0 1 8 0" />
          </svg>
          <span v-if="unlockedNow">{{ isOwner ? '祝福已拆开，慢慢看吧' : '平安夜已到，树主正在拆信' }}</span>
          <span v-else-if="countdown.days > 0">{{ countdown.text }} 一起拆开</span>
          <span v-else>还有 {{ countdown.text }} 拆开</span>
        </div>
        <div class="lit-pill">
          <span class="lit-spark" :class="{ on: litLevel > 0 }">✦</span>
          彩灯 {{ messages.length }}/{{ slotCount }} · {{ LIT_LEVELS[litLevel] }}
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
          {{ unlockedNow ? '生成拆信报告' : '生成分享海报' }}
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
            <button class="sub-btn" type="button" @click="openDecorModal">布置树</button>
            <button class="sub-btn" type="button" @click="openPasscodeModal">管理口令</button>
          </template>
          <template v-else>
            <button v-if="myReplied.length" class="sub-btn highlight" type="button" @click="receiptVisible = true">
<img class="sub-ico" src="/emoji/o_loveletter.png" alt="" /> TA 回复了你
            </button>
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
        <p class="mask-emoji"><img src="/emoji/o_xmas_tree.png" alt="" draggable="false" /></p>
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
      :voice-max-sec="voiceMaxSec"
      :submitting="submitting"
      :prompt="tree.prompt"
      :my-tree-code="myTreeCode"
      @submit="submitMessage"
    />

    <!-- 树主拆信面板 -->
    <LettersSheet
      :visible="lettersVisible"
      :messages="messages"
      :unlocked="unlockedNow && isOwner"
      :countdown-text="countdown.text"
      :owner-name="tree.ownerName"
      @close="lettersVisible = false"
      @delete="deleteMessage"
      @reply="replyMessage"
    />

    <!-- 分享海报 / 平安夜后的拆信报告 -->
    <ReportModal v-if="isOwner && unlockedNow" :visible="posterVisible" :tree="tree" :messages="messages" @close="posterVisible = false" />
    <PosterModal v-else :visible="posterVisible && !unlockedNow" :tree="tree" :messages="messages" @close="posterVisible = false" />

    <!-- 访客回执：TA 回复了我的祝福 -->
    <ReceiptModal :visible="receiptVisible" :receipts="myReceipts" :owner-name="tree.ownerName" @close="receiptVisible = false" />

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

      <!-- 布置树：树顶 / 冬夜皮肤 / 提问 -->
      <transition name="fade">
        <div v-if="decorVisible" class="modal-mask modal-scroll" @click.self="decorVisible = false">
          <div class="modal-card decor-card">
            <p class="modal-eyebrow">树主专属</p>
            <h3 class="modal-title">布置我的圣诞树</h3>

            <p class="decor-label">树顶挂件</p>
            <div class="topper-grid">
              <button
                v-for="t in TOPPERS"
                :key="t.id"
                type="button"
                class="topper-opt"
                :class="{ active: decorDraft.topperType === t.id }"
                @click="decorDraft.topperType = t.id"
              >
                <img :src="t.art" :alt="t.name" />
                <span>{{ t.name }}</span>
              </button>
            </div>

            <p class="decor-label">冬夜皮肤</p>
            <div class="theme-grid">
              <button
                v-for="t in THEMES"
                :key="t.id"
                type="button"
                class="theme-opt"
                :class="{ active: decorDraft.theme === t.id }"
                @click="decorDraft.theme = t.id"
              >
                <span class="theme-thumb" :style="{ backgroundImage: `url(${t.bg})` }"></span>
                <span>{{ t.name }}</span>
              </button>
            </div>

            <p class="decor-label">想问朋友们什么？<span class="decor-hint">{{ [...decorDraft.prompt].length }}/60</span></p>
            <textarea
              v-model="decorDraft.prompt"
              class="decor-textarea"
              rows="2"
              maxlength="60"
              placeholder="留空则显示默认标题"
            ></textarea>
            <div class="preset-wrap">
              <button v-for="p in PROMPT_PRESETS" :key="p" type="button" class="preset-chip" @click="decorDraft.prompt = p">
                {{ p }}
              </button>
            </div>

            <button class="modal-primary" type="button" :disabled="savingDecor" @click="saveDecor">
              {{ savingDecor ? '保存中…' : '保存布置' }}
            </button>
            <button class="modal-ghost" type="button" @click="decorVisible = false">取消</button>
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
            <button v-if="isOwner" class="menu-item" type="button" @click="openDecorModal">
              <span>布置我的树 · 树顶 / 皮肤 / 提问</span><span class="menu-hint">{{ theme.name }}</span>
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
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import SnowCanvas from '../components/SnowCanvas.vue';
import ToastHost from '../components/ToastHost.vue';
import WriteSheet from '../components/WriteSheet.vue';
import LettersSheet from '../components/LettersSheet.vue';
import PosterModal from '../components/PosterModal.vue';
import ReportModal from '../components/ReportModal.vue';
import ReceiptModal from '../components/ReceiptModal.vue';
import Fireworks from '../components/Fireworks.vue';
import { api } from '../lib/api.js';
import { TOPPERS, getOrnament, getTopper } from '../lib/ornaments.js';
import { SLOTS } from '../lib/slots.js';
import { THEMES, PROMPT_PRESETS, getTheme } from '../lib/themes.js';
import {
  getMyFirstTreeCode,
  getOwnerToken,
  getReceipts,
  removeOwnerToken,
  removeReceipt,
  saveOwnerToken,
  saveReceipt,
  setVerifiedFlag,
} from '../lib/store.js';
import { formatCountdown } from '../lib/time.js';
import { showToast } from '../lib/toast.js';
import { isMusicPlaying, startMusic, stopMusic, toggleMusic } from '../lib/music.js';

const route = useRoute();
const router = useRouter();

const code = computed(() => String(route.params.code || ''));

/* ---------- 彩灯点亮：满 3 个亮一层，满 8 个亮两层，满 15 个全亮 + 流星 ---------- */
const LIT_LEVELS = ['微亮', '半亮', '大亮', '全亮'];
// 树身上的灯泡坐标（相对 .tree-zone），沿树身轮廓分布
const LIGHTS = [
  [50, 8], [40, 18], [60, 18],
  [32, 29], [50, 29], [68, 29],
  [24, 41], [41, 41], [59, 41], [76, 41],
  [17, 53], [34, 53], [50, 53], [66, 53], [83, 53],
  [12, 66], [28, 66], [44, 66], [60, 66], [76, 66], [90, 66],
  [8, 80], [24, 80], [42, 80], [58, 80], [76, 80], [92, 80],
];
const litLevel = computed(() => {
  const n = messages.value.length;
  if (n >= slotCount.value) return 3;
  if (n >= 8) return 2;
  if (n >= 3) return 1;
  return 0;
});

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
const voiceMaxSec = ref(30);
let serverOffset = 0;
const ready = computed(() => !loadError.value && Boolean(tree.value.ownerName));

const topper = computed(() => getTopper(tree.value.topperType));
const theme = computed(() => getTheme(tree.value.theme));
const avatarChar = computed(() => (tree.value.ownerName || '圣').slice(0, 1));
// 访客如果在本机种过树，写祝福时可留下树号邀回访
const myTreeCode = computed(() => (isOwner.value ? '' : getMyFirstTreeCode(code.value)));

/* ---------- 访客回执：我送出的祝福是否被回复 ---------- */
const myReceipts = ref([]);
const myReplied = computed(() => myReceipts.value.filter((r) => r.replied));
const repliedIds = computed(() => new Set(myReplied.value.map((r) => r.id)));
const receiptVisible = ref(false);
function isReplied(m) {
  return Boolean(m) && repliedIds.value.has(m.id);
}

async function loadReceipts() {
  const saved = getReceipts(code.value);
  if (!saved.length) {
    myReceipts.value = [];
    return;
  }
  try {
    const data = await api.checkReceipts(code.value, saved.map((r) => r.token));
    myReceipts.value = data.receipts || [];
  } catch {
    /* 回执查询失败不影响主流程 */
  }
}

// 分享/微信标题跟随树主变化
watch(
  () => tree.value.ownerName,
  (name) => {
    if (name) document.title = `${name} 的圣诞树 · 树号 ${code.value}`;
  }
);

/* ---------------- 到点烟花 ---------------- */
const fireworksOn = ref(false);
const seenUnlocked = ref(false);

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
    if (!seenUnlocked.value && data.unlocked) seenUnlocked.value = true;
    if (data.maxContentLength) maxLength.value = data.maxContentLength;
    if (data.slotCount) slotCount.value = data.slotCount;
    if (data.voiceMaxSec) voiceMaxSec.value = data.voiceMaxSec;
    if (data.serverTime) serverOffset = new Date(data.serverTime).getTime() - Date.now();
    // 本机存的 token 已失效（比如树被重建），清掉避免反复携带
    if (token && !data.isOwner) removeOwnerToken(code.value);
    loadError.value = '';
    loadReceipts();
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

function slotLabel(slot) {
  const m = msgAt(slot.index);
  if (!m) return `第 ${slot.index + 1} 个空位，挂个祝福`;
  if (isReplied(m)) return `${m.senderName} 挂的祝福，TA 已回复你`;
  return `${m.senderName} 挂的祝福`;
}

function onSlotClick(slot) {
  const existing = msgAt(slot.index);
  if (existing) {
    // 访客点到自己被回复的挂件：直接看回应
    if (!isOwner.value && isReplied(existing)) {
      receiptVisible.value = true;
      return;
    }
    if (isOwner.value && unlockedNow.value) {
      lettersVisible.value = true;
    } else if (isOwner.value) {
      showToast('祝福还锁着，平安夜 20:00 一起拆开');
    } else if (existing.anonymous) {
      showToast('这里已经有一个匿名祝福啦，挑个空位挂吧');
    } else {
      showToast(`这里已经有「${existing.senderName}」的祝福啦，挑个空位挂吧`);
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
    // 语音 Blob 按浏览器 MIME 命名，后端按文件头校验
    let voiceUrl = '';
    if (payload.voiceBlob) {
      const extByType = { 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg' };
      const ext = extByType[payload.voiceBlob.type.split(';')[0]] || 'webm';
      const uploaded = await api.uploadVoice(code.value, new File([payload.voiceBlob], `voice.${ext}`, { type: payload.voiceBlob.type }));
      voiceUrl = uploaded.url;
    }
    const data = await api.postMessage(code.value, {
      slotIndex: payload.slotIndex,
      senderName: payload.senderName,
      anonymous: payload.anonymous,
      ornamentType: payload.ornamentType,
      paper: payload.paper,
      song: payload.song,
      voiceUrl,
      fromTree: payload.fromTree,
      content: payload.content,
      images,
    });
    // 保存回执令牌：平安夜后据此查看树主的回应
    if (data.receiptToken) saveReceipt(code.value, data.message?.id, data.receiptToken);
    writeVisible.value = false;
    showToast(payload.anonymous ? '已匿名挂好啦！平安夜 20:00 树主就能拆开' : '挂好啦！平安夜 20:00 树主就能拆开');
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
    removeReceipt(code.value, id);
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

/* ---------------- 树主：布置树（树顶 / 皮肤 / 提问） ---------------- */
const decorVisible = ref(false);
const decorDraft = reactive({ topperType: 'snowman', theme: 'aurora', prompt: '' });
const savingDecor = ref(false);

function openDecorModal() {
  menuVisible.value = false;
  decorDraft.topperType = tree.value.topperType || 'snowman';
  decorDraft.theme = tree.value.theme || 'aurora';
  decorDraft.prompt = tree.value.prompt || '';
  decorVisible.value = true;
}

async function saveDecor() {
  if (savingDecor.value) return;
  savingDecor.value = true;
  try {
    const data = await api.updateTree(
      code.value,
      { topperType: decorDraft.topperType, theme: decorDraft.theme, prompt: decorDraft.prompt.trim() },
      getOwnerToken(code.value)
    );
    tree.value = { ...tree.value, ...data.tree };
    decorVisible.value = false;
    showToast('布置好啦，刷新就能看到新的样子');
  } catch (err) {
    showToast(err?.message || '保存失败，请稍后再试');
  } finally {
    savingDecor.value = false;
  }
}

/* ---------------- 树主：回信 / 贴纸 ---------------- */
const replyingId = ref(0);
async function replyMessage(payload) {
  if (replyingId.value) return;
  replyingId.value = payload.id;
  try {
    const data = await api.replyMessage(code.value, payload.id, { reaction: payload.reaction, reply: payload.reply }, getOwnerToken(code.value));
    const m = messages.value.find((x) => x.id === payload.id);
    if (m) Object.assign(m, { reaction: data.reaction, reply: data.reply, repliedAt: data.repliedAt });
    showToast('回应已送达，TA 再来时就能看到');
  } catch (err) {
    showToast(err?.message || '回应失败，请稍后再试');
  } finally {
    replyingId.value = 0;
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
    const data = await api.updateTree(code.value, { passcode: newPasscode.value }, getOwnerToken(code.value));
    // 后端改口令时会轮换 owner_token，保存新 token 以保持本机管理权
    if (data.ownerToken) saveOwnerToken(code.value, data.ownerToken);
    passcodeVisible.value = false;
    showToast('口令已更新，旧设备需重新验证');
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
  document.title = '来给我的圣诞树挂个祝福吧';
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
      myReceipts.value = [];
      seenUnlocked.value = false;
      unlockTime.value = '';
      load();
    }
  }
);

// 到点瞬间：放一场 5 秒烟花，并拉一次完整内容（树主端）
// 页面本身是在解锁之后才打开的，不放烟花（seenUnlocked 在首次加载时标记）
watch(unlockedNow, (val, old) => {
  if (val && !old) {
    if (!seenUnlocked.value) {
      fireworksOn.value = true;
      setTimeout(() => (fireworksOn.value = false), 5200);
    }
    if (isOwner.value) load(true);
    loadReceipts();
  }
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
.lock-pill.open {
  color: #ffe6b8;
  border-color: rgba(255, 207, 122, 0.5);
  background: rgba(80, 50, 10, 0.45);
}
.title.has-prompt h1 {
  font-size: calc(var(--u) * 36);
  line-height: calc(var(--u) * 50);
  letter-spacing: calc(var(--u) * 1);
  padding: 0 calc(var(--u) * 70);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.title.has-prompt {
  top: calc(var(--u) * 112);
}
.lit-pill {
  display: inline-flex;
  align-items: center;
  gap: calc(var(--u) * 6);
  margin-top: calc(var(--u) * 8);
  height: calc(var(--u) * 32);
  padding: 0 calc(var(--u) * 14);
  border-radius: 999px;
  background: rgba(6, 18, 44, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: rgba(255, 244, 220, 0.7);
  font-size: calc(var(--u) * 16);
  font-variant-numeric: tabular-nums;
}
.lit-spark {
  color: rgba(255, 244, 220, 0.4);
}
.lit-spark.on {
  color: var(--warm);
  text-shadow: 0 0 calc(var(--u) * 10) var(--warm);
}

/* ---------- 彩灯点亮层（相对树身） ---------- */
.lights {
  position: absolute;
  left: 50%;
  top: calc(var(--u) * 420);
  width: calc(var(--u) * 505);
  height: calc(var(--u) * 720);
  transform: translateX(-50%);
  z-index: 4;
  pointer-events: none;
}
.bulb {
  position: absolute;
  width: calc(var(--u) * 10);
  height: calc(var(--u) * 10);
  margin: calc(var(--u) * -5) 0 0 calc(var(--u) * -5);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.18);
  box-shadow: none;
  transition: background 0.6s ease, box-shadow 0.6s ease;
}
/* 0 微亮：只亮顶部 3 颗；1 半亮；2 大亮；3 全亮 */
.bulb:nth-child(1n + 4) {
  opacity: 0.35;
}
.lights[data-level='1'] .bulb:nth-child(-n + 15),
.lights[data-level='2'] .bulb:nth-child(-n + 21),
.lights[data-level='3'] .bulb {
  opacity: 1;
}
.lights[data-level='0'] .bulb:nth-child(-n + 3),
.lights[data-level='1'] .bulb:nth-child(-n + 15),
.lights[data-level='2'] .bulb:nth-child(-n + 21),
.lights[data-level='3'] .bulb {
  background: #ffe08a;
  box-shadow: 0 0 calc(var(--u) * 12) rgba(255, 207, 122, 0.95), 0 0 calc(var(--u) * 26) rgba(255, 180, 80, 0.6);
  animation: bulb-twinkle 2.4s ease-in-out infinite;
}
.bulb:nth-child(3n) {
  animation-delay: 0.4s !important;
}
.bulb:nth-child(3n + 1) {
  animation-delay: 1.1s !important;
}
@keyframes bulb-twinkle {
  50% {
    filter: brightness(0.65);
  }
}
.lights[data-level='3'] .bulb {
  background: #fff0c0;
  box-shadow: 0 0 calc(var(--u) * 16) rgba(255, 220, 140, 1), 0 0 calc(var(--u) * 34) rgba(255, 180, 80, 0.8);
}
.meteor {
  position: absolute;
  left: 70%;
  top: -8%;
  width: calc(var(--u) * 120);
  height: calc(var(--u) * 2);
  background: linear-gradient(90deg, rgba(255, 255, 255, 0), #fff6d8);
  border-radius: 999px;
  transform: rotate(28deg);
  animation: meteor 6s ease-in 1s infinite;
  opacity: 0;
}
.meteor.m2 {
  left: 20%;
  top: -4%;
  animation-delay: 3.8s;
  animation-duration: 7s;
}
@keyframes meteor {
  0% {
    opacity: 0;
    transform: translate(0, 0) rotate(28deg);
  }
  4% {
    opacity: 1;
  }
  14% {
    opacity: 0;
    transform: translate(calc(var(--u) * -220), calc(var(--u) * 420)) rotate(28deg);
  }
  100% {
    opacity: 0;
  }
}
/* 满树：树身微微发光 */
.stage.is-full .layer-tree {
  filter: drop-shadow(0 0 calc(var(--u) * 36) rgba(255, 196, 96, 0.32));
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
/* 访客视角：这条祝福已被树主回复 */
.occupant-replied img {
  width: 78%;
  height: 78%;
  object-fit: contain;
}
.occupant-replied {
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
  box-shadow: 0 0 calc(var(--u) * 10) rgba(255, 207, 122, 0.8);
  animation: pulse-badge 1.8s ease-in-out infinite;
}
@keyframes pulse-badge {
  50% {
    transform: scale(1.15);
  }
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
.sub-btn.highlight {
  color: var(--warm);
  border-color: rgba(255, 207, 122, 0.55);
  animation: pulse-badge 1.8s ease-in-out infinite;
}
.sub-ico {
  width: 15px;
  height: 15px;
  object-fit: contain;
  vertical-align: -3px;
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
.mask-emoji img {
  width: calc(var(--u) * 96);
  height: calc(var(--u) * 96);
  object-fit: contain;
}
.mask-emoji {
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

/* 布置树弹窗 */
.modal-scroll {
  align-items: flex-start;
  padding: 4vh 24px;
  overflow-y: auto;
}
.decor-card {
  width: min(100%, 360px);
  text-align: left;
}
.decor-label {
  margin: 16px 0 8px;
  font-size: 13px;
  color: var(--cream-dim);
  display: flex;
  justify-content: space-between;
}
.decor-hint {
  font-size: 11px;
  color: rgba(255, 244, 220, 0.4);
}
.decor-card .modal-eyebrow,
.decor-card .modal-title {
  text-align: center;
}
.theme-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.theme-opt {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 5px;
  border-radius: 14px;
  border: 2px solid transparent;
  background: rgba(255, 255, 255, 0.04);
  font-size: 11px;
  color: rgba(255, 244, 220, 0.68);
  min-width: 0;
}
.theme-thumb {
  width: 100%;
  aspect-ratio: 16 / 10;
  border-radius: 10px;
  background-size: cover;
  background-position: center 20%;
}
.theme-opt.active {
  border-color: var(--warm);
  background: rgba(255, 207, 122, 0.12);
}
.theme-opt.active span {
  color: var(--warm);
}
.decor-textarea {
  width: 100%;
  resize: none;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.16);
  padding: 10px 12px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--cream);
  min-height: 64px;
}
.preset-wrap {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 8px 2px 4px;
  margin: 0 -2px 14px;
  scrollbar-width: none;
}
.preset-wrap::-webkit-scrollbar {
  display: none;
}
.preset-chip {
  flex: none;
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: var(--cream-dim);
  font-size: 12px;
  white-space: nowrap;
}
.decor-card .modal-primary {
  margin-top: 4px;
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
