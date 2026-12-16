<template>
  <teleport to="body">
    <transition name="ls">
      <div v-if="visible" class="ls-mask" @click.self="$emit('close')">
        <div class="ls" role="dialog" aria-modal="true">
          <div class="ls-handle"></div>
          <header class="ls-head">
            <div>
              <p class="ls-eyebrow">{{ unlocked ? '平安夜 · 拆信时间到' : '树主专属 · 拆信入口' }}</p>
              <h2 class="ls-title">{{ unlocked ? '树上的祝福' : '祝福还锁着' }}</h2>
            </div>
            <div v-if="unlocked && sortedMessages.length" class="ls-tools">
              <button type="button" class="ls-mode" :class="{ active: mode === 'flip' }" @click="mode = 'flip'">翻卡</button>
              <button type="button" class="ls-mode" :class="{ active: mode === 'list' }" @click="mode = 'list'">列表</button>
              <button class="ls-close" aria-label="关闭" @click="$emit('close')">✕</button>
            </div>
            <button v-else class="ls-close" aria-label="关闭" @click="$emit('close')">✕</button>
          </header>

          <div class="ls-body">
            <div v-if="!unlocked" class="lock-card">
              <div class="lock-ring">
                <img class="lock-emoji" src="/emoji/i_locked.png" alt="" draggable="false" />
              </div>
              <p class="lock-main">距离拆信还有</p>
              <p class="lock-count">{{ countdownText }}</p>
              <p class="lock-sub">已经挂了 {{ messages.length }} 个祝福，到点一起拆开</p>
            </div>

            <div v-if="!sortedMessages.length" class="empty">
              <p class="empty-emoji"><img src="/emoji/o_xmas_tree.png" alt="" draggable="false" /></p>
              <p>树上还空空的，把树号发给朋友吧</p>
            </div>

            <!-- 翻卡模式：像拆信一样一封封翻开 -->
            <div v-else-if="unlocked && mode === 'flip'" class="flip-wrap">
              <button type="button" class="flip-arrow left" :disabled="flipIndex <= 0" aria-label="上一封" @click="flip(-1)">‹</button>

              <div class="flip-stage">
                <transition :name="flipDir" mode="out-in">
                  <article :key="current.id" class="letter letter-paper" :class="[`paper-${current.paper || 'kraft'}`]">
                    <div class="letter-head">
                      <span class="letter-orn"><img :src="getOrnament(current.ornamentType).art" alt="" /></span>
                      <div class="letter-meta">
                        <p class="letter-sender">
                          <span>{{ current.anonymous ? '匿名朋友' : current.senderName }}</span>
                          <span v-if="current.anonymous" class="letter-tag anon">匿名</span>
                        </p>
                        <p class="letter-time">{{ formatDateTime(current.createdAt) }}</p>
                      </div>
                      <button class="letter-del" type="button" @click="askDelete(current)">拆下</button>
                    </div>

                    <div v-if="current.content" class="letter-content">{{ current.content }}</div>
                    <div v-if="current.images && current.images.length" class="letter-imgs">
                      <img v-for="src in current.images" :key="src" :src="src" alt="祝福配图" loading="lazy" />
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
                      去 TA 的树看看，回赠一个祝福 →
                    </router-link>
                  </article>
                </transition>
                <p class="flip-count">{{ flipIndex + 1 }} / {{ sortedMessages.length }}</p>
              </div>

              <button type="button" class="flip-arrow right" :disabled="flipIndex >= sortedMessages.length - 1" aria-label="下一封" @click="flip(1)">›</button>
            </div>

            <!-- 列表模式 -->
            <ul v-else class="letter-list">
              <li
                v-for="m in sortedMessages"
                :key="m.id"
                class="letter"
                :class="[`paper-${m.paper || 'kraft'}`, { locked: !unlocked }]"
              >
                <div class="letter-head">
                  <span class="letter-orn"><img :src="getOrnament(m.ornamentType).art" alt="" /></span>
                  <div class="letter-meta">
                    <p class="letter-sender">
                      <span>{{ m.anonymous ? '匿名朋友' : m.senderName }}</span>
                      <span v-if="m.anonymous" class="letter-tag anon">匿名</span>
                    </p>
                    <p class="letter-time">{{ formatDateTime(m.createdAt) }}</p>
                  </div>
                  <button class="letter-del" type="button" @click="askDelete(m)">拆下</button>
                </div>
                <template v-if="unlocked">
                  <div v-if="m.content" class="letter-content">{{ m.content }}</div>
                  <div v-if="m.images && m.images.length" class="letter-imgs">
                    <img v-for="src in m.images" :key="src" :src="src" alt="祝福配图" loading="lazy" />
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
                    去 TA 的树看看，回赠一个祝福 →
                  </router-link>
                </template>
                <p v-if="!unlocked" class="letter-content locked-text">
                  <span class="blur-line"></span>
                  <span class="blur-line short"></span>
                  <span class="locked-tip">到点才能拆开</span>
                </p>
              </li>
            </ul>

            <!-- 树主回应：翻卡模式下在底部，列表模式下每封信内 -->
            <div v-if="unlocked && sortedMessages.length && mode === 'flip'" class="reply-box">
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
                  <img class="reaction-emoji" :src="r.img" :alt="r.label" draggable="false" />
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

          <p class="ls-foot">{{ unlocked ? '贴个表情或写句回信，TA 再来时就能看到' : '拆下后不可恢复，请谨慎操作' }}</p>
        </div>
      </div>
    </transition>
  </teleport>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { getOrnament } from '../lib/ornaments.js';
import { formatDateTime } from '../lib/time.js';
import { REACTIONS, getReaction } from '../lib/papers.js';

const props = defineProps({
  visible: { type: Boolean, default: false },
  messages: { type: Array, default: () => [] },
  unlocked: { type: Boolean, default: false },
  countdownText: { type: String, default: '' },
  ownerName: { type: String, default: '' },
});

const emit = defineEmits(['close', 'delete', 'reply']);

const sortedMessages = computed(() => [...props.messages].sort((a, b) => a.slotIndex - b.slotIndex));

/* ---------- 翻卡 ---------- */
const mode = ref('flip');
const flipIndex = ref(0);
const flipDir = ref('flip-next');
const current = computed(() => sortedMessages.value[Math.min(flipIndex.value, sortedMessages.value.length - 1)] || {});

function flip(delta) {
  const next = flipIndex.value + delta;
  if (next < 0 || next >= sortedMessages.value.length) return;
  flipDir.value = delta > 0 ? 'flip-next' : 'flip-prev';
  flipIndex.value = next;
  replyDraft.value = '';
}

function onKeydown(e) {
  if (e.key === 'Escape') emit('close');
  if (!props.unlocked || mode.value === 'list') return;
  if (e.key === 'ArrowRight') flip(1);
  if (e.key === 'ArrowLeft') flip(-1);
}

watch(
  () => props.visible,
  (open) => {
    if (open) {
      document.addEventListener('keydown', onKeydown);
      mode.value = props.unlocked ? 'flip' : 'list';
      flipIndex.value = 0;
    } else {
      document.removeEventListener('keydown', onKeydown);
    }
  }
);

onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown));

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
  // 再点一次同一个贴纸 = 撤销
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
</script>

<style scoped>
.ls-mask {
  position: fixed;
  inset: 0;
  z-index: 130;
  background: rgba(2, 8, 24, 0.66);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  backdrop-filter: blur(3px);
}
.ls {
  width: 100%;
  max-width: 520px;
  max-height: 88dvh;
  display: flex;
  flex-direction: column;
  background: linear-gradient(180deg, #16305c 0%, #0c1f45 55%, #081733 100%);
  border-radius: 26px 26px 0 0;
  border-top: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 -18px 60px rgba(0, 0, 0, 0.55);
  padding: 8px 20px calc(14px + env(safe-area-inset-bottom));
  animation: sheet-up 0.3s cubic-bezier(0.22, 0.9, 0.3, 1);
}
.ls-handle {
  width: 42px;
  height: 5px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.22);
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
  margin: 0 0 4px;
  font-size: 12px;
  color: var(--warm);
  letter-spacing: 0.06em;
}
.ls-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 22px;
  color: var(--cream);
}
.ls-tools {
  display: flex;
  align-items: center;
  gap: 6px;
}
.ls-mode {
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: rgba(255, 244, 220, 0.6);
  font-size: 12px;
}
.ls-mode.active {
  background: rgba(255, 207, 122, 0.18);
  border-color: rgba(255, 207, 122, 0.6);
  color: var(--warm);
}
.ls-close {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: var(--cream-dim);
  font-size: 14px;
  margin-left: 6px;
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
  padding: 18px 12px 20px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px dashed rgba(255, 207, 122, 0.35);
}
.lock-ring {
  width: 62px;
  height: 62px;
  margin: 0 auto 10px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at 50% 40%, rgba(255, 207, 122, 0.28), rgba(255, 207, 122, 0.04));
  border: 1px solid rgba(255, 207, 122, 0.45);
  animation: floaty 3.2s ease-in-out infinite;
}
.lock-emoji {
  width: 30px;
  height: 30px;
  object-fit: contain;
}
.lock-main {
  margin: 0;
  font-size: 12px;
  color: var(--cream-dim);
}
.lock-count {
  margin: 4px 0 6px;
  font-size: 22px;
  font-weight: 700;
  color: var(--warm);
  font-variant-numeric: tabular-nums;
  text-shadow: 0 0 18px rgba(255, 207, 122, 0.4);
}
.lock-sub {
  margin: 0;
  font-size: 12px;
  color: rgba(255, 244, 220, 0.5);
}

.empty {
  text-align: center;
  padding: 30px 0 40px;
  color: rgba(255, 244, 220, 0.6);
  font-size: 14px;
}
.empty-emoji {
  margin: 0 0 8px;
}
.empty-emoji img {
  width: 44px;
  height: 44px;
  object-fit: contain;
}
.song-ico {
  width: 13px;
  height: 13px;
  object-fit: contain;
  vertical-align: -2px;
  margin-right: 2px;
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
  height: 56px;
  border-radius: 17px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: var(--cream);
  font-size: 24px;
  line-height: 1;
}
.flip-arrow:disabled {
  opacity: 0.25;
}
.flip-count {
  margin: 0;
  text-align: center;
  font-size: 12px;
  color: rgba(255, 244, 220, 0.5);
  font-variant-numeric: tabular-nums;
}
.flip-next-enter-active,
.flip-next-leave-active,
.flip-prev-enter-active,
.flip-prev-leave-active {
  transition: transform 0.26s ease, opacity 0.26s ease;
}
.flip-next-enter-from {
  transform: translateX(40px) rotate(3deg);
  opacity: 0;
}
.flip-next-leave-to {
  transform: translateX(-40px) rotate(-3deg);
  opacity: 0;
}
.flip-prev-enter-from {
  transform: translateX(-40px) rotate(-3deg);
  opacity: 0;
}
.flip-prev-leave-to {
  transform: translateX(40px) rotate(3deg);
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
  border-radius: 18px;
  padding: 12px 14px;
  background: linear-gradient(180deg, rgba(255, 244, 220, 0.12), rgba(255, 244, 220, 0.06));
  border: 1px solid rgba(255, 244, 220, 0.16);
}
/* 解锁后：按写信人选的信纸皮肤渲染，拆开像开盲盒 */
.letter:not(.locked) {
  background: var(--paper-bg);
  border-color: transparent;
  color: var(--paper-ink);
  font-family: var(--paper-font);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);
}
.letter.locked {
  background: rgba(255, 255, 255, 0.04);
  border-style: dashed;
}
.letter-head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.letter-orn {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
  display: grid;
  place-items: center;
  flex: none;
}
.letter:not(.locked) .letter-orn {
  background: rgba(255, 255, 255, 0.5);
}
.letter-orn img {
  width: 28px;
  height: 28px;
}
.letter-meta {
  flex: 1;
  min-width: 0;
}
.letter-sender {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--cream);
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
  border-radius: 999px;
  border: 1px solid transparent;
}
.letter-tag.anon {
  color: #d9d2ff;
  background: rgba(139, 122, 255, 0.16);
  border-color: rgba(139, 122, 255, 0.4);
}
.letter:not(.locked) .letter-tag.anon {
  color: #4a3aa8;
  background: rgba(139, 122, 255, 0.14);
  border-color: rgba(90, 70, 200, 0.3);
}
.letter-time {
  margin: 2px 0 0;
  font-size: 11px;
  color: rgba(255, 244, 220, 0.5);
}
.letter:not(.locked) .letter-time {
  color: var(--paper-sub);
}
.letter-del {
  flex: none;
  font-size: 12px;
  padding: 6px 10px;
  border-radius: 12px;
  color: #ffb4a8;
  background: rgba(214, 58, 47, 0.14);
  border: 1px solid rgba(214, 58, 47, 0.35);
}
.letter:not(.locked) .letter-del {
  color: #9c2a20;
  background: rgba(214, 58, 47, 0.1);
  border-color: rgba(214, 58, 47, 0.3);
}
.letter-content {
  margin: 10px 0 0;
  font-size: 15px;
  line-height: 1.7;
  color: var(--cream);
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
  position: relative;
}
.blur-line {
  display: block;
  height: 10px;
  border-radius: 5px;
  background: rgba(255, 244, 220, 0.14);
  filter: blur(2px);
  width: 92%;
}
.blur-line.short {
  width: 58%;
}
.locked-tip {
  font-size: 11px;
  color: rgba(255, 244, 220, 0.45);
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
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.05);
}
.letter:not(.locked) .letter-imgs img {
  border: 3px solid #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.18);
}

/* 点歌卡：复古黑胶 */
.song-card {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 12px;
  padding: 12px 14px;
  border-radius: 16px;
  background: rgba(10, 10, 20, 0.86);
  color: #f4f4f4;
  font-family: var(--font-sans);
}
.vinyl {
  flex: none;
  width: 58px;
  height: 58px;
  border-radius: 50%;
  background: repeating-radial-gradient(circle at 50% 50%, #111 0 2px, #222 2px 4px);
  position: relative;
  box-shadow: 0 0 0 2px #333, 0 4px 12px rgba(0, 0, 0, 0.5);
  animation: spin 6s linear infinite;
}
.vinyl span {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 20px;
  height: 20px;
  margin: -10px 0 0 -10px;
  border-radius: 50%;
  background: linear-gradient(135deg, #ffcf7a, #d63a2f);
}
.vinyl span::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 5px;
  height: 5px;
  margin: -2.5px 0 0 -2.5px;
  border-radius: 50%;
  background: #111;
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
  font-size: 15px;
  font-weight: 600;
}
.song-artist {
  margin: 2px 0 0;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
}
.song-lyric {
  margin: 6px 0 0;
  font-size: 13px;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.8);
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
  border-radius: 12px;
  background: rgba(255, 207, 122, 0.18);
  color: #7a4a10;
  font-size: 13px;
  font-family: var(--font-sans);
  text-decoration: none;
}

/* ---------- 回应 ---------- */
.reply-box {
  flex: none;
  padding: 12px 14px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.12);
}
.reply-label {
  margin: 0 0 8px;
  font-size: 12px;
  color: var(--cream-dim);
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
  height: 34px;
  padding: 0 10px;
  border-radius: 17px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.14);
  font-size: 12px;
  color: rgba(255, 244, 220, 0.7);
}
.reaction-emoji {
  width: 20px;
  height: 20px;
  object-fit: contain;
}
.reaction.active {
  background: rgba(255, 207, 122, 0.22);
  border-color: var(--warm);
  color: var(--warm);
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
  border-radius: 19px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.14);
  padding: 0 14px;
  font-size: 14px;
  color: var(--cream);
}
.reply-send {
  flex: none;
  height: 38px;
  padding: 0 18px;
  border-radius: 19px;
  background: linear-gradient(135deg, #ffe1a1, #f59a3a);
  color: #3a1d08;
  font-size: 14px;
  font-weight: 700;
}
.reply-send:disabled {
  opacity: 0.5;
}
.reply-sent {
  margin-top: 8px;
  font-size: 12px;
  color: rgba(255, 244, 220, 0.65);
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
.ls-foot {
  flex: none;
  margin: 10px 0 0;
  text-align: center;
  font-size: 11px;
  color: rgba(255, 244, 220, 0.35);
}

.ls-enter-active,
.ls-leave-active {
  transition: opacity 0.24s ease;
}
.ls-enter-from,
.ls-leave-to {
  opacity: 0;
}
</style>
