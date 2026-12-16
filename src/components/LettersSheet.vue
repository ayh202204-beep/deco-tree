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
            <button class="ls-close" aria-label="关闭" @click="$emit('close')">✕</button>
          </header>

          <div class="ls-body">
            <div v-if="!unlocked" class="lock-card">
              <div class="lock-ring">
                <span class="lock-emoji">🔒</span>
              </div>
              <p class="lock-main">距离拆信还有</p>
              <p class="lock-count">{{ countdownText }}</p>
              <p class="lock-sub">已经挂了 {{ messages.length }} 个祝福，到点一起拆开</p>
            </div>

            <div v-if="!messages.length" class="empty">
              <p class="empty-emoji">🌲</p>
              <p>树上还空空的，把树号发给朋友吧</p>
            </div>

            <ul v-else class="letter-list">
              <li
                v-for="m in sortedMessages"
                :key="m.id"
                class="letter"
                :class="{ locked: !unlocked && !m.public, 'is-public': m.public }"
              >
                <div class="letter-head">
                  <span class="letter-orn"><img :src="getOrnament(m.ornamentType).art" alt="" /></span>
                  <div class="letter-meta">
                    <p class="letter-sender">
                      <span>{{ m.anonymous ? '匿名朋友' : m.senderName }}</span>
                      <span v-if="m.public" class="letter-tag pub">公开</span>
                      <span v-else class="letter-tag priv">悄悄话</span>
                    </p>
                    <p class="letter-time">挂件 #{{ m.slotIndex + 1 }} · {{ formatDateTime(m.createdAt) }}</p>
                  </div>
                  <button class="letter-del" type="button" @click="askDelete(m)">拆下</button>
                </div>
                <p v-if="(unlocked || m.public) && m.content" class="letter-content">{{ m.content }}</p>
                <div
                  v-if="(unlocked || m.public) && m.images && m.images.length"
                  class="letter-imgs"
                >
                  <img v-for="src in m.images" :key="src" :src="src" alt="祝福配图" loading="lazy" />
                </div>
                <p v-if="!unlocked && !m.public" class="letter-content locked-text">
                  <span class="blur-line"></span>
                  <span class="blur-line short"></span>
                  <span class="locked-tip">到点才能拆开</span>
                </p>
              </li>
            </ul>
          </div>

          <p class="ls-foot">拆下后不可恢复，请谨慎操作</p>
        </div>
      </div>
    </transition>
  </teleport>
</template>

<script setup>
import { computed } from 'vue';
import { getOrnament } from '../lib/ornaments.js';
import { formatDateTime } from '../lib/time.js';

const props = defineProps({
  visible: { type: Boolean, default: false },
  messages: { type: Array, default: () => [] },
  unlocked: { type: Boolean, default: false },
  countdownText: { type: String, default: '' },
});

const emit = defineEmits(['close', 'delete']);

const sortedMessages = computed(() => [...props.messages].sort((a, b) => a.slotIndex - b.slotIndex));

function askDelete(m) {
  const ok = window.confirm(`确定把「${m.senderName}」的挂件从树上拆下来吗？拆下后不可恢复。`);
  if (ok) emit('delete', m.id);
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
  -webkit-backdrop-filter: blur(3px);
}
.ls {
  width: 100%;
  max-width: 520px;
  max-height: 86dvh;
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
.ls-close {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: var(--cream-dim);
  font-size: 14px;
}
.ls-body {
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  margin-top: 12px;
  flex: 1;
}

.lock-card {
  text-align: center;
  padding: 18px 12px 20px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px dashed rgba(255, 207, 122, 0.35);
  margin-bottom: 14px;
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
  font-size: 26px;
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
  font-size: 34px;
  margin: 0 0 8px;
}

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
.letter.locked {
  background: rgba(255, 255, 255, 0.04);
  border-style: dashed;
}
.letter.is-public {
  border-color: rgba(255, 207, 122, 0.4);
  box-shadow: 0 0 18px rgba(255, 207, 122, 0.08);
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
.letter-tag.pub {
  color: #3a1d08;
  background: linear-gradient(135deg, #ffe8b4, #f5a53f);
}
.letter-tag.priv {
  color: rgba(255, 244, 220, 0.55);
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.14);
}
.letter-time {
  margin: 2px 0 0;
  font-size: 11px;
  color: rgba(255, 244, 220, 0.5);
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
.letter-content {
  margin: 10px 0 0;
  font-size: 15px;
  line-height: 1.7;
  color: var(--cream);
  white-space: pre-wrap;
  word-break: break-word;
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
  filter: none;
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
</style>
