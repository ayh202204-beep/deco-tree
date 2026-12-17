<template>
  <teleport to="body">
    <transition name="ls">
      <div v-if="visible" class="ls-mask" @click.self="$emit('close')">
        <div class="ls" role="dialog" aria-modal="true">
          <div class="ls-handle"></div>
          <header class="ls-head">
            <div>
              <p class="ls-eyebrow">
                <template v-if="unlocked">
                  已收到 {{ sortedMessages.length }} 封 · {{ unopenedCount ? `${unopenedCount} 封待拆` : '已全部拆阅' }}
                </template>
                <template v-else>树主拆信箱</template>
              </p>
              <h2 class="ls-title">{{ unlocked ? '平安夜来信' : '祝福还锁着' }}</h2>
            </div>
            <div v-if="unlocked && sortedMessages.length" class="ls-tools">
              <button v-if="unopenedCount > 1" type="button" class="ls-mode" @click="openAllAtOnce">全拆</button>
              <button type="button" class="ls-mode" :class="{ active: mode === 'flip' }" @click="mode = 'flip'">翻卡</button>
              <button type="button" class="ls-mode" :class="{ active: mode === 'list' }" @click="switchToList">列表</button>
              <button class="ls-close" type="button" aria-label="关闭" @click="$emit('close')">✕</button>
            </div>
            <button v-else class="ls-close" type="button" aria-label="关闭" @click="$emit('close')">✕</button>
          </header>

          <div ref="bodyRef" class="ls-body">
            <div v-if="!unlocked" class="lock-card">
              <div class="lock-ring">
                <img class="lock-emoji" src="/emoji/i_locked.png" width="28" height="28" alt="" draggable="false" />
              </div>
              <p class="lock-main">距离平安夜 20:00 拆信还有</p>
              <p class="lock-count">{{ countdownText }}</p>
              <p class="lock-sub">已挂上 {{ messages.length }} 份祝福，当晚 20:00 统一开启</p>
            </div>

            <div v-if="!sortedMessages.length" class="empty">
              <p class="empty-emoji"><img src="/emoji/o_xmas_tree.png" width="42" height="42" alt="" draggable="false" /></p>
              <p>树上还空着，把树号或海报发给朋友吧</p>
            </div>

            <!-- 翻卡模式：未拆信件先展示 3D 火漆信封，点击或自动开封抽信 -->
            <div v-else-if="unlocked && mode === 'flip'" class="flip-wrap">
              <button type="button" class="flip-arrow left" :disabled="flipIndex <= 0 || isAnimatingUnseal" aria-label="上一封" @click="flip(-1)">‹</button>

              <div class="flip-stage">
                <transition :name="flipDir" mode="out-in">
                  <!-- 态 A：火漆信封（未拆 或 正在播放拆信动画） -->
                  <div
                    v-if="showEnvelopeForCurrent"
                    :key="`env-${current.id}`"
                    class="env-stage"
                    :class="[`env-${current.paper || 'kraft'}`, { 'is-opening': isAnimatingUnseal, 'flap-back': flapBehind }]"
                    role="button"
                    tabindex="0"
                    :aria-label="`拆开 ${current.anonymous ? '匿名朋友' : current.senderName} 的来信`"
                    @click="triggerUnseal"
                    @keyup.enter="triggerUnseal"
                  >
                    <div class="envelope">
                      <!-- 信封底衬 -->
                      <div class="env-back"></div>

                      <!-- 信封内的信纸：开封后从信封袋向上抽出 -->
                      <div class="env-slip" :class="`paper-${current.paper || 'kraft'}`">
                        <p class="env-slip-to">To {{ ownerName || '你' }}</p>
                        <p class="env-slip-line">{{ slipPreview }}</p>
                      </div>

                      <!-- 信封前袋（左右折页 + 底折页 SVG，无锯齿缝隙） -->
                      <svg class="env-pocket" viewBox="0 0 360 244" preserveAspectRatio="none" aria-hidden="true">
                        <path d="M0,0 L180,132 L0,244 Z" class="pocket-side" />
                        <path d="M360,0 L180,132 L360,244 Z" class="pocket-side-r" />
                        <path d="M0,244 L152,118 Q180,98 208,118 L360,244 Z" class="pocket-bottom" />
                        <path d="M0,244 L152,118 Q180,98 208,118 L360,244" fill="none" class="pocket-crease" stroke-width="1.2" />
                      </svg>

                      <!-- 信封正面落款 -->
                      <div class="env-meta">
                        <span class="env-from">来自 {{ current.anonymous ? '一位匿名朋友' : current.senderName }}</span>
                        <span class="env-date">{{ formatDateTime(current.createdAt) }}</span>
                      </div>

                      <!-- 信封上封舌（绕顶边 3D 翻开） -->
                      <div class="env-flap-wrap">
                        <svg class="env-flap" viewBox="0 0 360 146" preserveAspectRatio="none" aria-hidden="true">
                          <path d="M0,0 L360,0 L204,132 Q180,148 156,132 Z" class="flap-face" />
                          <path d="M2,0 L156,132 Q180,148 204,132 L358,0" fill="none" class="pocket-crease" stroke-width="1.2" />
                        </svg>
                      </div>

                      <!-- 火漆印章（嵌着朋友选的挂件） -->
                      <div class="env-seal">
                        <span class="seal-ripple"></span>
                        <span class="seal-wax">
                          <img :src="getOrnament(current.ornamentType).art" width="28" height="28" alt="" draggable="false" />
                        </span>
                      </div>
                    </div>

                    <p class="env-hint">{{ isAnimatingUnseal ? '正在拆开信封…' : '轻触火漆印章拆信' }}</p>
                  </div>

                  <!-- 态 B：已拆开的完整信纸贺卡 -->
                  <article
                    v-else
                    :key="`card-${current.id}`"
                    class="letter letter-paper"
                    :class="[`paper-${current.paper || 'kraft'}`, { 'just-unsealed': justUnsealedId === current.id }]"
                  >
                    <div class="letter-head">
                      <span class="letter-orn"><img :src="getOrnament(current.ornamentType).art" width="28" height="28" alt="" /></span>
                      <div class="letter-meta">
                        <p class="letter-sender">
                          <span>{{ current.anonymous ? '匿名朋友' : current.senderName }}</span>
                          <span v-if="current.anonymous" class="letter-tag anon">匿名</span>
                        </p>
                        <p class="letter-time">{{ formatDateTime(current.createdAt) }}</p>
                      </div>
                      <div class="letter-actions">
                        <button class="letter-act" type="button" title="重看拆信动画" @click="replayEnvelope">重拆</button>
                        <button class="letter-act" type="button" @click="exportingMsg = current">保存贺卡</button>
                        <button class="letter-del" type="button" @click="askDelete(current)">拆下</button>
                      </div>
                    </div>

                    <div v-if="current.content" class="letter-content">{{ current.content }}</div>
                    <div v-if="current.images && current.images.length" class="letter-imgs">
                      <img
                        v-for="(src, idx) in current.images"
                        :key="src"
                        :src="src"
                        alt="祝福配图，点击放大"
                        loading="lazy"
                        decoding="async"
                        @click="openLightbox(current.images, idx)"
                      />
                    </div>
                    <div v-if="current.song" class="song-card">
                      <div class="vinyl"><span></span></div>
                      <div class="song-meta">
                        <p class="song-title"><img class="song-ico" src="/emoji/i_music.png" alt="" />{{ current.song.title }}</p>
                        <p v-if="current.song.artist" class="song-artist">{{ current.song.artist }}</p>
                        <p v-if="current.song.lyric" class="song-lyric">“{{ current.song.lyric }}”</p>
                      </div>
                    </div>
                    <audio v-if="current.voiceUrl" :src="current.voiceUrl" controls class="voice-audio"></audio>
                    <router-link v-if="current.fromTree" class="visit-link" :to="`/t/${current.fromTree}`">
                      去 TA 的圣诞树回赠一份祝福 →
                    </router-link>
                  </article>
                </transition>
                <p class="flip-count">{{ flipIndex + 1 }} / {{ sortedMessages.length }}</p>
              </div>

              <button type="button" class="flip-arrow right" :disabled="flipIndex >= sortedMessages.length - 1 || isAnimatingUnseal" aria-label="下一封" @click="flip(1)">›</button>
            </div>

            <!-- 列表模式 -->
            <template v-else>
              <div v-if="unlocked && sortedMessages.length >= 4" class="filter-bar">
                <button
                  type="button"
                  class="filter-chip"
                  :class="{ active: listFilter === 'all' }"
                  @click="listFilter = 'all'"
                >
                  全部 {{ sortedMessages.length }}
                </button>
                <button
                  type="button"
                  class="filter-chip"
                  :class="{ active: listFilter === 'unread' }"
                  @click="listFilter = 'unread'"
                >
                  待拆 {{ unopenedCount }}
                </button>
                <button
                  type="button"
                  class="filter-chip"
                  :class="{ active: listFilter === 'unreplied' }"
                  @click="listFilter = 'unreplied'"
                >
                  未回 {{ unrepliedCount }}
                </button>
              </div>

              <div v-if="unlocked && sortedMessages.length >= 6" class="search-bar">
                <input
                  v-model="searchQuery"
                  class="search-input"
                  type="search"
                  maxlength="40"
                  placeholder="搜索署名、正文或歌名…"
                />
                <button v-if="searchQuery" type="button" class="search-clear" aria-label="清除搜索" @click="searchQuery = ''">✕</button>
              </div>

              <div v-if="!filteredListMessages.length" class="empty">
                <p>{{ searchQuery.trim() ? '没有找到匹配的祝福' : '当前筛选下没有信件' }}</p>
              </div>

              <ul v-else class="letter-list">
                <li
                  v-for="m in filteredListMessages"
                  :key="m.id"
                  :data-msg-id="m.id"
                  class="letter"
                  :class="[`paper-${m.paper || 'kraft'}`, { locked: !unlocked }]"
                  @click="unlocked && markOpened(m.id)"
                >
                  <div class="letter-head">
                    <span class="letter-orn"><img :src="getOrnament(m.ornamentType).art" width="28" height="28" alt="" /></span>
                    <div class="letter-meta">
                      <p class="letter-sender">
                        <span>{{ m.anonymous ? '匿名朋友' : m.senderName }}</span>
                        <span v-if="m.anonymous" class="letter-tag anon">匿名</span>
                        <span v-if="unlocked && !isOpened(m.id)" class="letter-tag unread">待拆</span>
                      </p>
                      <p class="letter-time">{{ formatDateTime(m.createdAt) }}</p>
                    </div>
                    <div class="letter-actions">
                      <button v-if="unlocked" class="letter-act" type="button" @click.stop="toggleListReply(m)">
                        {{ listReplyId === m.id ? '收起' : m.repliedAt ? '改回应' : '回应' }}
                      </button>
                      <button v-if="unlocked" class="letter-act" type="button" @click.stop="exportingMsg = m">保存贺卡</button>
                      <button class="letter-del" type="button" @click.stop="askDelete(m)">拆下</button>
                    </div>
                  </div>
                  <template v-if="unlocked">
                    <div v-if="m.content" class="letter-content">{{ m.content }}</div>
                    <div v-if="m.images && m.images.length" class="letter-imgs">
                      <img
                        v-for="(src, idx) in m.images"
                        :key="src"
                        :src="src"
                        alt="祝福配图，点击放大"
                        loading="lazy"
                        decoding="async"
                        @click.stop="openLightbox(m.images, idx)"
                      />
                    </div>
                    <div v-if="m.song" class="song-card">
                      <div class="vinyl"><span></span></div>
                      <div class="song-meta">
                        <p class="song-title"><img class="song-ico" src="/emoji/i_music.png" alt="" />{{ m.song.title }}</p>
                        <p v-if="m.song.artist" class="song-artist">{{ m.song.artist }}</p>
                        <p v-if="m.song.lyric" class="song-lyric">“{{ m.song.lyric }}”</p>
                      </div>
                    </div>
                    <audio v-if="m.voiceUrl" :src="m.voiceUrl" controls class="voice-audio"></audio>
                    <router-link v-if="m.fromTree" class="visit-link" :to="`/t/${m.fromTree}`">
                      去 TA 的圣诞树回赠一份祝福 →
                    </router-link>

                    <div v-if="m.repliedAt && (m.reaction || m.reply)" class="list-replied">
                      <span>已回应：</span>
                      <img v-if="reactionOf(m.reaction)" class="reply-sent-emoji" :src="reactionOf(m.reaction).img" alt="" draggable="false" />
                      <span v-if="m.reply">{{ m.reply }}</span>
                    </div>

                    <div v-if="listReplyId === m.id" class="list-reply-editor" @click.stop>
                      <div class="reaction-row">
                        <button
                          v-for="r in REACTIONS"
                          :key="r.id"
                          type="button"
                          class="reaction on-paper-rx"
                          :class="{ active: m.reaction === r.id }"
                          @click="sendListReaction(m, r.id)"
                        >
                          <img class="reaction-emoji" :src="r.img" width="16" height="16" :alt="r.label" draggable="false" />
                          <span>{{ r.label }}</span>
                        </button>
                      </div>
                      <div class="reply-input-row">
                        <input
                          v-model="listReplyDraft"
                          class="reply-input on-paper-input"
                          type="text"
                          maxlength="200"
                          placeholder="写一句回信（选填）"
                          @keyup.enter="sendListReply(m)"
                        />
                        <button class="reply-send" type="button" @click="sendListReply(m)">送出</button>
                      </div>
                    </div>
                  </template>
                  <p v-if="!unlocked" class="letter-content locked-text">
                    <span class="blur-line"></span>
                    <span class="blur-line short"></span>
                    <span class="locked-tip">平安夜 20:00 后可见正文</span>
                  </p>
                </li>
              </ul>
            </template>

            <!-- 树主回应：仅在当前信封已拆开后展示，避免未拆时剧透 -->
            <div v-if="unlocked && sortedMessages.length && mode === 'flip' && !showEnvelopeForCurrent" class="reply-box">
              <p class="reply-label">回应这封祝福</p>
              <div class="reaction-row">
                <button
                  v-for="r in REACTIONS"
                  :key="r.id"
                  type="button"
                  class="reaction"
                  :class="{ active: current.reaction === r.id }"
                  @click="sendReaction(r.id)"
                >
                  <img class="reaction-emoji" :src="r.img" width="18" height="18" :alt="r.label" draggable="false" />
                  <span>{{ r.label }}</span>
                </button>
              </div>
              <div class="reply-input-row">
                <input v-model="replyDraft" class="reply-input" type="text" maxlength="200" placeholder="写一句回信（选填）" />
                <button class="reply-send" type="button" :disabled="replying" @click="sendReply">送出</button>
              </div>
              <div v-if="current.repliedAt && (current.reaction || current.reply)" class="reply-sent">
                已回应：
                <img v-if="reactionOf(current.reaction)" class="reply-sent-emoji" :src="reactionOf(current.reaction).img" alt="" draggable="false" />
                <span v-if="current.reply">{{ current.reply }}</span>
              </div>
            </div>
          </div>

          <div v-if="unlocked && sortedMessages.length" class="ls-foot-bar">
            <span class="ls-foot-tip">长按贺卡可保存 · 点配图可看原图</span>
            <div class="ls-foot-links">
              <button type="button" class="ls-report-link" @click="$emit('keepsake')">纪念长图</button>
              <span class="ls-foot-sep">·</span>
              <button type="button" class="ls-report-link" @click="$emit('report')">拆信报告 →</button>
            </div>
          </div>
          <p v-else class="ls-foot">拆下挂件后不可恢复，请谨慎操作</p>
        </div>
      </div>
    </transition>
  </teleport>

  <CardExportModal
    :visible="Boolean(exportingMsg)"
    :message="exportingMsg"
    :owner-name="ownerName"
    :tree-code="treeCode"
    @close="exportingMsg = null"
  />

  <ImageLightbox
    :images="lightbox.images"
    :start-index="lightbox.index"
    @close="lightbox.images = []"
  />
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue';
import CardExportModal from './CardExportModal.vue';
import ImageLightbox from './ImageLightbox.vue';
import { getOrnament } from '../lib/ornaments.js';
import { formatDateTime } from '../lib/time.js';
import { REACTIONS, getReaction } from '../lib/papers.js';
import { playUnsealChime } from '../lib/music.js';

const props = defineProps({
  visible: { type: Boolean, default: false },
  messages: { type: Array, default: () => [] },
  unlocked: { type: Boolean, default: false },
  countdownText: { type: String, default: '' },
  ownerName: { type: String, default: '' },
  treeCode: { type: String, default: '' },
  openedIds: { type: Array, default: () => [] },
  initialMessageId: { type: Number, default: 0 },
  autoUnseal: { type: Boolean, default: false },
});

const emit = defineEmits(['close', 'delete', 'reply', 'opened', 'opened-all', 'report', 'keepsake']);

const sortedMessages = computed(() => [...props.messages].sort((a, b) => a.slotIndex - b.slotIndex));
const openedSet = computed(() => new Set(props.openedIds));
const isOpened = (id) => openedSet.value.has(id);
const unopenedCount = computed(() => sortedMessages.value.filter((m) => !openedSet.value.has(m.id)).length);
const unrepliedCount = computed(() => sortedMessages.value.filter((m) => !(m.repliedAt && (m.reaction || m.reply))).length);

const listFilter = ref('all');
const searchQuery = ref('');
const filteredListMessages = computed(() => {
  let list = sortedMessages.value;
  if (props.unlocked) {
    if (listFilter.value === 'unread') list = list.filter((m) => !openedSet.value.has(m.id));
    else if (listFilter.value === 'unreplied') list = list.filter((m) => !(m.repliedAt && (m.reaction || m.reply)));
    const q = searchQuery.value.trim().toLowerCase();
    if (q) {
      list = list.filter((m) => {
        const hay = [
          m.anonymous ? '匿名' : m.senderName,
          m.content,
          m.song?.title,
          m.song?.artist,
          m.song?.lyric,
          m.reply,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
    }
  }
  return list;
});

const lightbox = reactive({ images: [], index: 0 });
function openLightbox(imgs, idx) {
  lightbox.images = imgs || [];
  lightbox.index = idx || 0;
}

function markOpened(id) {
  if (props.unlocked && id && !openedSet.value.has(id)) {
    emit('opened', id);
  }
}

/* ---------- 单张贺卡导出 ---------- */
const exportingMsg = ref(null);

/* ---------- 翻卡与 3D 火漆信封拆信动画 ---------- */
const bodyRef = ref(null);
const mode = ref('flip');
const flipIndex = ref(0);
const flipDir = ref('flip-next');
const current = computed(() => sortedMessages.value[Math.min(flipIndex.value, Math.max(0, sortedMessages.value.length - 1))] || {});

// 拆信动画状态机
const isAnimatingUnseal = ref(false);
const flapBehind = ref(false);
const replaySealedId = ref(0);
const justUnsealedId = ref(0);
let unsealTimers = [];

function clearUnsealTimers() {
  for (const t of unsealTimers) clearTimeout(t);
  unsealTimers = [];
  isAnimatingUnseal.value = false;
  flapBehind.value = false;
}

const showEnvelopeForCurrent = computed(() => {
  const id = current.value?.id;
  if (!props.unlocked || !id) return false;
  if (isAnimatingUnseal.value) return true;
  if (replaySealedId.value === id) return true;
  return !openedSet.value.has(id);
});

const slipPreview = computed(() => {
  const m = current.value;
  if (!m) return '';
  if (m.content) return [...m.content].slice(0, 32).join('') + ([...m.content].length > 32 ? '…' : '');
  if (m.song?.title) return `♪ 点了一首《${m.song.title}》送给你`;
  if (m.images?.length) return `附有 ${m.images.length} 张冬夜照片`;
  if (m.voiceUrl) return '附有一段亲口录制的语音祝福';
  return '一份来自冬夜的祝福';
});

function triggerUnseal() {
  const id = current.value?.id;
  if (!id || isAnimatingUnseal.value) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    replaySealedId.value = 0;
    justUnsealedId.value = id;
    markOpened(id);
    return;
  }
  isAnimatingUnseal.value = true;
  flapBehind.value = false;
  playUnsealChime();

  // 240ms：封舌已翻过 90°，切到信纸后方以便信纸顺畅抽出
  unsealTimers.push(
    setTimeout(() => {
      flapBehind.value = true;
    }, 240)
  );

  // 900ms：信纸抽出完毕，落定为完整可交互贺卡，并消掉树上未拆光晕
  unsealTimers.push(
    setTimeout(() => {
      isAnimatingUnseal.value = false;
      flapBehind.value = false;
      replaySealedId.value = 0;
      justUnsealedId.value = id;
      markOpened(id);
    }, 900)
  );
}

function replayEnvelope() {
  const id = current.value?.id;
  if (!id) return;
  clearUnsealTimers();
  justUnsealedId.value = 0;
  replaySealedId.value = id;
  unsealTimers.push(
    setTimeout(() => {
      if (props.visible && current.value?.id === id) triggerUnseal();
    }, 160)
  );
}

function openAllAtOnce() {
  clearUnsealTimers();
  replaySealedId.value = 0;
  emit('opened-all');
}

/* ---------- 列表已读观察 ---------- */
let listObserver = null;
function teardownObserver() {
  listObserver?.disconnect();
  listObserver = null;
}

async function setupListObserver() {
  teardownObserver();
  if (!props.unlocked || mode.value !== 'list' || typeof IntersectionObserver === 'undefined') return;
  await nextTick();
  const root = bodyRef.value;
  if (!root) return;
  listObserver = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          const id = Number(e.target.getAttribute('data-msg-id'));
          if (id) markOpened(id);
        }
      }
    },
    { root, threshold: 0.45 }
  );
  root.querySelectorAll('[data-msg-id]').forEach((el) => listObserver.observe(el));
}

function switchToList() {
  clearUnsealTimers();
  replaySealedId.value = 0;
  mode.value = 'list';
  setupListObserver();
}

function flip(delta) {
  if (isAnimatingUnseal.value) return;
  const next = flipIndex.value + delta;
  if (next < 0 || next >= sortedMessages.value.length) return;
  clearUnsealTimers();
  replaySealedId.value = 0;
  justUnsealedId.value = 0;
  flipDir.value = delta > 0 ? 'flip-next' : 'flip-prev';
  flipIndex.value = next;
  replyDraft.value = '';
}

watch([listFilter, searchQuery], () => {
  if (props.visible && mode.value === 'list') setupListObserver();
});

function onKeydown(e) {
  if (exportingMsg.value || lightbox.images.length) return;
  if (e.key === 'Escape') emit('close');
  if (!props.unlocked || mode.value === 'list') return;
  if (e.key === 'ArrowRight') flip(1);
  if (e.key === 'ArrowLeft') flip(-1);
  if ((e.key === 'Enter' || e.key === ' ') && showEnvelopeForCurrent.value && !isAnimatingUnseal.value) {
    e.preventDefault();
    triggerUnseal();
  }
}

watch(
  () => props.visible,
  (open) => {
    clearUnsealTimers();
    replaySealedId.value = 0;
    justUnsealedId.value = 0;
    if (open) {
      document.addEventListener('keydown', onKeydown);
      listFilter.value = 'all';
      searchQuery.value = '';
      listReplyId.value = 0;
      mode.value = props.unlocked ? 'flip' : 'list';
      let startIdx = 0;
      if (props.unlocked && sortedMessages.value.length) {
        if (props.initialMessageId) {
          const hit = sortedMessages.value.findIndex((m) => m.id === props.initialMessageId);
          if (hit >= 0) startIdx = hit;
        } else {
          const firstUnread = sortedMessages.value.findIndex((m) => !openedSet.value.has(m.id));
          if (firstUnread >= 0) startIdx = firstUnread;
        }
      }
      flipIndex.value = startIdx;
      const target = sortedMessages.value[startIdx];
      // 从树上直接点未拆挂件或点「拆开平安夜来信」进入：停顿 220ms 让视线看清信封后自动开封
      if (props.unlocked && props.autoUnseal && target?.id && !openedSet.value.has(target.id)) {
        unsealTimers.push(
          setTimeout(() => {
            if (props.visible && current.value?.id === target.id) triggerUnseal();
          }, 240)
        );
      }
    } else {
      teardownObserver();
      document.removeEventListener('keydown', onKeydown);
    }
  }
);

onBeforeUnmount(() => {
  clearUnsealTimers();
  teardownObserver();
  document.removeEventListener('keydown', onKeydown);
});

function askDelete(m) {
  const ok = window.confirm(`确定把「${m.anonymous ? '匿名朋友' : m.senderName}」的挂件从树上拆下来吗？拆下后不可恢复。`);
  if (ok) emit('delete', m.id);
}

/* ---------- 树主回应 ---------- */
const replying = ref(false);
const replyDraft = ref('');
const reactionOf = (id) => getReaction(id);

function sendReaction(id) {
  if (replying.value) return;
  const next = current.value.reaction === id ? '' : id;
  const reply = replyDraft.value.trim();
  if (!next && !reply) return;
  emit('reply', { id: current.value.id, reaction: next, reply });
}

function sendReply() {
  if (replying.value) return;
  if (!replyDraft.value.trim()) return;
  emit('reply', { id: current.value.id, reaction: current.value.reaction || '', reply: replyDraft.value.trim() });
  replyDraft.value = '';
}

const listReplyId = ref(0);
const listReplyDraft = ref('');

function toggleListReply(m) {
  if (listReplyId.value === m.id) {
    listReplyId.value = 0;
    listReplyDraft.value = '';
  } else {
    listReplyId.value = m.id;
    listReplyDraft.value = m.reply || '';
  }
}

function sendListReaction(m, rxId) {
  const next = m.reaction === rxId ? '' : rxId;
  const reply = listReplyDraft.value.trim();
  if (!next && !reply) return;
  emit('reply', { id: m.id, reaction: next, reply });
}

function sendListReply(m) {
  if (!listReplyDraft.value.trim()) return;
  emit('reply', { id: m.id, reaction: m.reaction || '', reply: listReplyDraft.value.trim() });
  listReplyId.value = 0;
  listReplyDraft.value = '';
}
</script>

<style scoped>
.ls-mask {
  position: fixed;
  inset: 0;
  z-index: 130;
  background: rgba(6, 10, 18, 0.78);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.ls {
  width: 100%;
  max-width: 520px;
  max-height: 88dvh;
  display: flex;
  flex-direction: column;
  background: var(--surface);
  border-radius: 22px 22px 0 0;
  border-top: 1px solid var(--line-strong);
  box-shadow: 0 -16px 48px rgba(0, 0, 0, 0.5);
  padding: 8px 18px calc(14px + env(safe-area-inset-bottom));
  animation: sheet-up 0.26s var(--ease);
}
.ls-handle {
  width: 38px;
  height: 4px;
  border-radius: 2px;
  background: var(--line-strong);
  margin: 2px auto 12px;
  flex: none;
}
.ls-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex: none;
}
.ls-eyebrow {
  margin: 0 0 3px;
  font-size: 12px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.ls-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 21px;
  font-weight: 600;
  color: var(--text);
}
.ls-tools {
  display: flex;
  align-items: center;
  gap: 6px;
}
.ls-mode {
  height: 30px;
  padding: 0 11px;
  border-radius: 10px;
  background: var(--surface-2);
  border: 1px solid var(--line);
  color: var(--text-2);
  font-size: 12px;
}
.ls-mode.active {
  background: var(--accent-soft);
  border-color: var(--accent);
  color: var(--accent);
}
.ls-close {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--surface-2);
  border: 1px solid var(--line);
  color: var(--text-2);
  font-size: 13px;
  margin-left: 2px;
}
.ls-body {
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  margin-top: 12px;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.lock-card {
  text-align: center;
  padding: 18px 14px 20px;
  border-radius: 16px;
  background: var(--surface-2);
  border: 1px solid var(--line);
}
.lock-ring {
  width: 54px;
  height: 54px;
  margin: 0 auto 10px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--accent-soft);
  border: 1px solid rgba(214, 180, 124, 0.35);
}
.lock-emoji {
  width: 26px;
  height: 26px;
  object-fit: contain;
}
.lock-main {
  margin: 0;
  font-size: 12px;
  color: var(--text-2);
}
.lock-count {
  margin: 6px 0;
  font-size: 21px;
  font-weight: 600;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}
.lock-sub {
  margin: 0;
  font-size: 12px;
  color: var(--text-3);
}

.empty {
  text-align: center;
  padding: 32px 0 40px;
  color: var(--text-2);
  font-size: 14px;
}
.empty-emoji {
  margin: 0 0 8px;
}
.empty-emoji img {
  width: 42px;
  height: 42px;
  object-fit: contain;
}
.song-ico {
  width: 13px;
  height: 13px;
  object-fit: contain;
  vertical-align: -2px;
  margin-right: 3px;
}

/* ============ 3D 火漆信封拆信仪式 ============ */
.env-kraft {
  --env-base: #cdb089;
  --env-side: #d7bc96;
  --env-side-r: #cfb38c;
  --env-bottom: #dfc7a4;
  --env-flap: #e5cfae;
  --env-flap-open: #c1a37b;
  --env-crease: rgba(96, 66, 34, 0.22);
  --env-ink: #47301e;
  --env-sub: rgba(71, 48, 30, 0.62);
}
.env-snow {
  --env-base: #c1d3ea;
  --env-side: #cdddf1;
  --env-side-r: #c4d5ec;
  --env-bottom: #d8e6f7;
  --env-flap: #e1edfb;
  --env-flap-open: #b3c6df;
  --env-crease: rgba(45, 76, 122, 0.2);
  --env-ink: #1e3254;
  --env-sub: rgba(30, 50, 84, 0.6);
}
.env-plaid {
  --env-base: #d8bfa3;
  --env-side: #e2cbb1;
  --env-side-r: #dac2a7;
  --env-bottom: #ead6be;
  --env-flap: #f0dec8;
  --env-flap-open: #c9ae90;
  --env-crease: rgba(122, 48, 38, 0.2);
  --env-ink: #4b2a1e;
  --env-sub: rgba(75, 42, 30, 0.62);
}
.env-polaroid {
  --env-base: #d8d4cc;
  --env-side: #e3dfd7;
  --env-side-r: #dcd8d0;
  --env-bottom: #ece9e2;
  --env-flap: #f3f0ea;
  --env-flap-open: #cac5bc;
  --env-crease: rgba(40, 40, 40, 0.14);
  --env-ink: #282828;
  --env-sub: rgba(40, 40, 40, 0.56);
}

.env-stage {
  padding: 36px 8px 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;
  user-select: none;
  outline: none;
}
.envelope {
  position: relative;
  width: min(100%, 348px);
  aspect-ratio: 360 / 244;
  perspective: 960px;
  transition: transform 0.25s var(--ease);
}
.env-stage:active:not(.is-opening) .envelope {
  transform: scale(0.985);
}
.env-back {
  position: absolute;
  inset: 0;
  border-radius: 14px;
  background: var(--env-base);
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.36), inset 0 2px 10px rgba(0, 0, 0, 0.14);
  z-index: 1;
}

/* 信封袋内的信纸：开封时向上抽出 */
.env-slip {
  position: absolute;
  left: 6.5%;
  right: 6.5%;
  top: 10%;
  height: 82%;
  border-radius: 11px;
  padding: 16px 18px;
  background: var(--paper-bg);
  color: var(--paper-ink);
  font-family: var(--paper-font);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);
  z-index: 2;
  transform: translateY(10%) scale(0.96);
  opacity: 0.92;
  transition: transform 0.62s cubic-bezier(0.22, 1, 0.36, 1) 0.24s, opacity 0.25s ease 0.2s;
  overflow: hidden;
}
.env-stage.is-opening .env-slip {
  transform: translateY(-42%) scale(1);
  opacity: 1;
}
.env-slip-to {
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--paper-ink);
  border-bottom: 1px solid var(--paper-line);
  padding-bottom: 6px;
}
.env-slip-line {
  margin: 0;
  font-size: 14px;
  line-height: 1.65;
  color: var(--paper-ink);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* 信封前折袋 */
.env-pocket {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border-radius: 14px;
  overflow: hidden;
  z-index: 3;
  pointer-events: none;
}
.pocket-side {
  fill: var(--env-side);
}
.pocket-side-r {
  fill: var(--env-side-r);
}
.pocket-bottom {
  fill: var(--env-bottom);
}
.pocket-crease {
  stroke: var(--env-crease);
}

.env-meta {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: 13px;
  z-index: 4;
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  pointer-events: none;
}
.env-from {
  font-family: var(--font-serif);
  font-size: 13px;
  font-weight: 600;
  color: var(--env-ink);
  max-width: 65%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.env-date {
  font-size: 11px;
  color: var(--env-sub);
  font-variant-numeric: tabular-nums;
}

/* 顶部三角封舌：绕顶边 3D 翻开 */
.env-flap-wrap {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 60%;
  z-index: 4;
  transform-origin: 50% 0%;
  transform: rotateX(0deg);
  transition: transform 0.46s cubic-bezier(0.32, 0.72, 0, 1) 0.06s;
  pointer-events: none;
  border-radius: 14px 14px 0 0;
  overflow: visible;
}
.env-stage.flap-back .env-flap-wrap {
  z-index: 1;
}
.env-stage.is-opening .env-flap-wrap {
  transform: rotateX(176deg);
}
.env-flap {
  width: 100%;
  height: 100%;
  display: block;
  filter: drop-shadow(0 3px 5px rgba(0, 0, 0, 0.12));
}
.flap-face {
  fill: var(--env-flap);
  transition: fill 0.25s ease 0.14s;
}
.env-stage.flap-back .flap-face {
  fill: var(--env-flap-open);
}

/* 火漆印章 */
.env-seal {
  position: absolute;
  left: 50%;
  top: 53%;
  width: 58px;
  height: 58px;
  margin: -29px 0 0 -29px;
  z-index: 5;
  display: grid;
  place-items: center;
  transition: transform 0.24s var(--ease), opacity 0.22s ease;
}
.seal-wax {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: radial-gradient(circle at 36% 30%, #b8473c 0%, #8f2d24 68%, #6d2019 100%);
  border: 2px solid rgba(226, 191, 132, 0.78);
  box-shadow: 0 5px 14px rgba(0, 0, 0, 0.34), inset 0 1px 2px rgba(255, 232, 200, 0.35);
  display: grid;
  place-items: center;
}
.seal-wax img {
  width: 28px;
  height: 28px;
  object-fit: contain;
}
.seal-ripple {
  position: absolute;
  inset: -5px;
  border-radius: 50%;
  border: 1.5px solid rgba(214, 180, 124, 0.55);
  opacity: 0;
  animation: seal-pulse 2.4s ease-in-out infinite;
}
@keyframes seal-pulse {
  0%,
  100% {
    opacity: 0.2;
    transform: scale(0.96);
  }
  50% {
    opacity: 0.75;
    transform: scale(1.09);
  }
}
.env-stage.is-opening .env-seal {
  transform: scale(1.16);
  opacity: 0;
}

.env-hint {
  margin: 14px 0 0;
  font-size: 12px;
  color: var(--accent);
  letter-spacing: 0.04em;
}

/* 信纸刚从信封抽出落定时的柔和展开过渡 */
.letter.just-unsealed {
  animation: card-settle 0.32s cubic-bezier(0.22, 1, 0.36, 1) both;
}
@keyframes card-settle {
  from {
    opacity: 0.55;
    transform: translateY(12px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

/* ---------- 翻卡 ---------- */
.flip-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
}
.flip-stage {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.flip-arrow {
  flex: none;
  width: 34px;
  height: 54px;
  border-radius: 12px;
  background: var(--surface-2);
  border: 1px solid var(--line);
  color: var(--text);
  font-size: 22px;
  line-height: 1;
}
.flip-arrow:disabled {
  opacity: 0.25;
}
.flip-count {
  margin: 0;
  text-align: center;
  font-size: 12px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.flip-next-enter-active,
.flip-next-leave-active,
.flip-prev-enter-active,
.flip-prev-leave-active {
  transition: transform 0.22s var(--ease), opacity 0.22s ease;
}
.flip-next-enter-from {
  transform: translateX(28px);
  opacity: 0;
}
.flip-next-leave-to {
  transform: translateX(-28px);
  opacity: 0;
}
.flip-prev-enter-from {
  transform: translateX(-28px);
  opacity: 0;
}
.flip-prev-leave-to {
  transform: translateX(28px);
  opacity: 0;
}

/* ---------- 信件 ---------- */
.letter-list {
  list-style: none;
  margin: 0;
  padding: 0 0 8px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.letter {
  border-radius: 16px;
  padding: 13px 14px;
  background: var(--surface-2);
  border: 1px solid var(--line);
}
.letter:not(.locked) {
  background: var(--paper-bg);
  border-color: transparent;
  color: var(--paper-ink);
  font-family: var(--paper-font);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.22);
}
.letter.locked {
  background: var(--surface-2);
}
.letter-head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.letter-orn {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.06);
  display: grid;
  place-items: center;
  flex: none;
}
.letter:not(.locked) .letter-orn {
  background: rgba(255, 255, 255, 0.55);
}
.letter-orn img {
  width: 26px;
  height: 26px;
}
.letter-meta {
  flex: 1;
  min-width: 0;
}
.letter-sender {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.letter:not(.locked) .letter-sender {
  color: var(--paper-ink);
}
.letter-sender > span:first-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.letter-tag {
  flex: none;
  font-size: 10px;
  font-weight: 500;
  line-height: 1.5;
  padding: 1px 6px;
  border-radius: 6px;
  font-family: var(--font-sans);
}
.letter-tag.anon {
  color: var(--text-2);
  background: rgba(255, 255, 255, 0.08);
}
.letter:not(.locked) .letter-tag.anon {
  color: var(--paper-sub);
  background: rgba(0, 0, 0, 0.06);
}
.letter-tag.unread {
  color: #7c5115;
  background: rgba(214, 180, 124, 0.35);
}
.letter-time {
  margin: 2px 0 0;
  font-size: 11px;
  color: var(--text-3);
  font-family: var(--font-sans);
}
.letter:not(.locked) .letter-time {
  color: var(--paper-sub);
}
.letter-actions {
  display: flex;
  align-items: center;
  gap: 5px;
  flex: none;
  font-family: var(--font-sans);
}
.letter-act {
  font-size: 12px;
  padding: 5px 8px;
  border-radius: 9px;
  color: var(--paper-ink);
  background: rgba(0, 0, 0, 0.06);
  border: 1px solid var(--paper-line);
}
.letter-del {
  flex: none;
  font-size: 12px;
  padding: 5px 8px;
  border-radius: 9px;
  color: #e59c94;
  background: rgba(184, 69, 58, 0.14);
  border: 1px solid rgba(184, 69, 58, 0.32);
}
.letter:not(.locked) .letter-del {
  color: #8f2d24;
  background: rgba(184, 69, 58, 0.08);
  border-color: rgba(184, 69, 58, 0.25);
}
.letter-content {
  margin: 11px 0 0;
  font-size: 15px;
  line-height: 1.72;
  color: var(--text);
  white-space: pre-wrap;
  word-break: break-word;
}
.letter:not(.locked) .letter-content {
  color: var(--paper-ink);
}
.locked-text {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.blur-line {
  display: block;
  height: 9px;
  border-radius: 4px;
  background: rgba(236, 228, 214, 0.08);
  width: 88%;
}
.blur-line.short {
  width: 54%;
}
.locked-tip {
  font-size: 11px;
  color: var(--text-3);
}
.letter-imgs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-top: 10px;
}
.letter-imgs img {
  width: 100%;
  aspect-ratio: 1 / 1;
  object-fit: cover;
  border-radius: 10px;
  border: 2px solid #fff;
  background: rgba(0, 0, 0, 0.05);
  cursor: zoom-in;
}

.filter-bar {
  display: flex;
  gap: 6px;
  flex: none;
}
.filter-chip {
  height: 28px;
  padding: 0 11px;
  border-radius: 999px;
  background: var(--surface-2);
  border: 1px solid var(--line);
  color: var(--text-2);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.filter-chip.active {
  background: var(--accent-soft);
  border-color: var(--accent);
  color: var(--accent);
}
.search-bar {
  position: relative;
  flex: none;
}
.search-input {
  width: 100%;
  height: 36px;
  padding: 0 34px 0 12px;
  border-radius: 10px;
  background: var(--surface-2);
  border: 1px solid var(--line-strong);
  color: var(--text);
  font-size: 13px;
}
.search-input:focus {
  border-color: var(--accent);
}
.search-clear {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  width: 24px;
  height: 24px;
  border-radius: 50%;
  color: var(--text-3);
  font-size: 11px;
}

.list-replied {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px dashed var(--paper-line);
  font-size: 12px;
  font-family: var(--font-sans);
  color: var(--paper-sub);
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.list-reply-editor {
  margin-top: 10px;
  padding: 10px;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.05);
  border: 1px solid var(--paper-line);
  font-family: var(--font-sans);
}
.reaction.on-paper-rx {
  background: rgba(255, 255, 255, 0.55);
  border-color: var(--paper-line);
  color: var(--paper-ink);
  height: 28px;
  padding: 0 8px;
  font-size: 11px;
}
.reaction.on-paper-rx.active {
  background: rgba(214, 180, 124, 0.35);
  border-color: #8f6322;
  color: #5a3b0e;
}
.reply-input.on-paper-input {
  background: rgba(255, 255, 255, 0.72);
  border-color: var(--paper-line);
  color: var(--paper-ink);
}
.reply-input.on-paper-input::placeholder {
  color: var(--paper-sub);
}

/* 点歌卡 */
.song-card {
  display: flex;
  align-items: center;
  gap: 13px;
  margin-top: 12px;
  padding: 11px 13px;
  border-radius: 14px;
  background: #171b24;
  color: #f3ece0;
  font-family: var(--font-sans);
}
.vinyl {
  flex: none;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: repeating-radial-gradient(circle at 50% 50%, #101216 0 2px, #20242c 2px 4px);
  position: relative;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.08);
  animation: spin 8s linear infinite;
}
.vinyl span {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 18px;
  height: 18px;
  margin: -9px 0 0 -9px;
  border-radius: 50%;
  background: var(--accent);
}
.vinyl span::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 4px;
  height: 4px;
  margin: -2px 0 0 -2px;
  border-radius: 50%;
  background: #171b24;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.song-meta {
  min-width: 0;
}
.song-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}
.song-artist {
  margin: 2px 0 0;
  font-size: 12px;
  color: rgba(243, 236, 224, 0.6);
}
.song-lyric {
  margin: 5px 0 0;
  font-size: 13px;
  line-height: 1.5;
  color: rgba(243, 236, 224, 0.82);
}
.voice-audio {
  width: 100%;
  height: 40px;
  margin-top: 10px;
}
.visit-link {
  display: block;
  margin-top: 12px;
  padding: 9px 12px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.06);
  border: 1px solid var(--paper-line);
  color: var(--paper-ink);
  font-size: 13px;
  font-family: var(--font-sans);
  text-decoration: none;
}

/* ---------- 回应 ---------- */
.reply-box {
  flex: none;
  padding: 12px 14px;
  border-radius: 16px;
  background: var(--surface-2);
  border: 1px solid var(--line);
}
.reply-label {
  margin: 0 0 8px;
  font-size: 12px;
  color: var(--text-2);
}
.reaction-row {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.reaction {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 10px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--line);
  font-size: 12px;
  color: var(--text-2);
}
.reaction-emoji {
  width: 18px;
  height: 18px;
  object-fit: contain;
}
.reaction.active {
  background: var(--accent-soft);
  border-color: var(--accent);
  color: var(--accent);
}
.reply-input-row {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}
.reply-input {
  flex: 1;
  min-width: 0;
  height: 38px;
  border-radius: 10px;
  background: var(--bg);
  border: 1px solid var(--line-strong);
  padding: 0 12px;
  font-size: 14px;
  color: var(--text);
}
.reply-input:focus {
  border-color: var(--accent);
}
.reply-send {
  flex: none;
  height: 38px;
  padding: 0 16px;
  border-radius: 10px;
  background: var(--text);
  color: var(--on-paper);
  font-size: 14px;
  font-weight: 600;
}
.reply-send:disabled {
  opacity: 0.45;
}
.reply-sent {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--text-2);
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.reply-sent-emoji {
  width: 18px;
  height: 18px;
  object-fit: contain;
  vertical-align: -4px;
}
.ls-foot-bar {
  flex: none;
  margin: 10px 0 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.ls-foot-tip {
  font-size: 11px;
  color: var(--text-3);
}
.ls-foot-links {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}
.ls-foot-sep {
  color: var(--text-3);
  font-size: 12px;
}
.ls-report-link {
  flex: none;
  font-size: 12px;
  color: var(--accent);
  padding: 4px 2px;
}
.ls-foot {
  flex: none;
  margin: 10px 0 0;
  text-align: center;
  font-size: 11px;
  color: var(--text-3);
}

.ls-enter-active,
.ls-leave-active {
  transition: opacity 0.2s ease;
}
.ls-enter-from,
.ls-leave-to {
  opacity: 0;
}
</style>
