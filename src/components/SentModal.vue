<template>
  <teleport to="body">
    <transition name="fade">
      <div v-if="visible" class="sent-mask" role="dialog" aria-modal="true" aria-label="祝福已挂上枝头" @click.self="$emit('close')">
        <div class="sent-card">
          <div class="sent-orn">
            <img :src="ornamentArt" width="48" height="48" alt="" draggable="false" />
          </div>
          <h3 class="sent-title">你的祝福已挂上枝头</h3>
          <p class="sent-desc">
            平安夜 20:00 准时送达{{ ownerName ? ` ${ownerName}` : '' }}
          </p>
          <p v-if="anonymous" class="sent-note">已隐去署名，TA 拆开时也不会知道是你</p>

          <div class="sent-actions">
            <button class="btn btn-primary btn-block" type="button" @click="goPlant">
              我也要种一棵圣诞树
            </button>
            <div class="sent-row">
              <button v-if="myTreeCode" class="btn btn-secondary sent-half" type="button" @click="goMyTree">
                回我的树
              </button>
              <button class="btn btn-secondary sent-half" type="button" @click="openPoster">
                帮 TA 发张海报
              </button>
            </div>
            <button class="btn btn-quiet sent-stay" type="button" @click="$emit('close')">
              留在这里再看看
            </button>
          </div>
        </div>
      </div>
    </transition>
  </teleport>
</template>

<script setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { getOrnament } from '../lib/ornaments.js';

const props = defineProps({
  visible: { type: Boolean, default: false },
  ornamentType: { type: String, default: 'gift' },
  anonymous: { type: Boolean, default: false },
  ownerName: { type: String, default: '' },
  myTreeCode: { type: String, default: '' },
});

const emit = defineEmits(['close', 'poster']);
const router = useRouter();

const ornamentArt = computed(() => getOrnament(props.ornamentType).art);

function goPlant() {
  emit('close');
  router.push('/');
}

function goMyTree() {
  const target = props.myTreeCode;
  emit('close');
  if (target) router.push(`/t/${target}`);
}

function openPoster() {
  emit('close');
  emit('poster');
}
</script>

<style scoped>
.sent-mask {
  position: fixed;
  inset: 0;
  z-index: 145;
  background: rgba(6, 10, 18, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.sent-card {
  width: min(100%, 340px);
  border-radius: var(--radius-lg);
  background: var(--surface);
  border: 1px solid var(--line-strong);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.55);
  padding: 28px 22px 18px;
  text-align: center;
  animation: card-in 0.24s var(--ease) both;
}
@keyframes card-in {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
.sent-orn {
  width: 72px;
  height: 72px;
  margin: 0 auto 16px;
  border-radius: 50%;
  background: var(--surface-2);
  border: 1px solid var(--line-strong);
  display: grid;
  place-items: center;
}
.sent-orn img {
  width: 46px;
  height: 46px;
  object-fit: contain;
}
.sent-title {
  margin: 0 0 8px;
  font-family: var(--font-serif);
  font-size: 21px;
  font-weight: 600;
  color: var(--text);
}
.sent-desc {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-2);
}
.sent-note {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--text-3);
}
.sent-actions {
  margin-top: 22px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.sent-row {
  display: flex;
  gap: 8px;
}
.sent-half {
  flex: 1;
  height: 42px;
  padding: 0 12px;
  font-size: 14px;
}
.sent-stay {
  height: 36px;
  font-size: 13px;
}
</style>
