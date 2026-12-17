<template>
  <div class="viewport">
    <div
      ref="stageRef"
      class="stage"
      :class="[`theme-${theme.id}`, { 'is-full': litLevel >= 3, 'is-unlocked': unlockedNow }]"
      :style="{ '--u': `${u}px` }"
    >
      <!-- 图层 1：冬夜背景 + 小木屋窗户彩蛋 + Canvas 飘雪 -->
      <img class="layer-bg" :src="theme.bg" alt="" draggable="false" />

      <!-- 左下角小木屋窗户关灯遮罩与点击热区（跟随 cover 缩放精确定位） -->
      <div class="cabin-dim" :class="{ off: !cabinLit }" :style="cabinGlowStyle" aria-hidden="true"></div>
      <div class="cabin-pane" :class="{ off: !cabinLit }" :style="cabinWinLeftStyle" aria-hidden="true"></div>
      <div class="cabin-pane" :class="{ off: !cabinLit }" :style="cabinWinRightStyle" aria-hidden="true"></div>
      <button
        v-if="ready"
        type="button"
        class="cabin-hit"
        :style="cabinHitStyle"
        :aria-label="cabinLit ? '关掉小木屋的灯' : '点亮小木屋的灯'"
        @click="toggleCabinLight"
      ></button>

      <SnowCanvas ref="snowRef" />
      <Fireworks v-if="fireworksOn" @done="fireworksOn = false" />

      <div class="frame">
        <!-- 图层 2 / 3：圣诞树身 + 彩灯（在树枝之上、挂件与署名之下）+ 树顶挂件 + 15 个分页槽位 -->
        <div
          class="tree-zone"
          :class="{ 'is-shaking': treeShaking }"
          @click="onTreeBlankClick"
          @touchstart.passive="onTreeTouchStart"
          @touchend.passive="onTreeTouchEnd"
        >
          <img class="layer-tree" src="/tree.webp" alt="" draggable="false" />
          <div v-if="ready" class="lights" :data-level="litLevel" aria-hidden="true">
            <span v-for="(b, i) in LIGHTS" :key="i" class="bulb" :style="{ left: b[0] + '%', top: b[1] + '%' }"></span>
            <span v-if="litLevel >= 3" class="meteor"></span>
            <span v-if="litLevel >= 3" class="meteor m2"></span>
          </div>
          <img class="layer-topper" :src="topper.art" alt="" draggable="false" />

          <template v-if="ready">
            <transition :name="pageSlideName" mode="out-in">
              <div :key="currentPage" class="slots-layer">
                <button
                  v-for="slot in SLOTS"
                  :key="slot.index"
                  type="button"
                  class="slot"
                  :style="{ left: `${slot.xt}%`, top: `${slot.yt}%` }"
                  :aria-label="slotLabel(slot)"
                  @click.stop="onSlotClick(slot)"
                >
                  <template v-if="msgAt(slot.index)">
                    <span
                      class="occupant"
                      :class="{
                        'is-unopened': isUnopenedForOwner(msgAt(slot.index)),
                        'is-mine': isMine(msgAt(slot.index)),
                      }"
                    >
                      <img
                        :src="getOrnament(msgAt(slot.index).ornamentType).art"
                        width="38"
                        height="38"
                        alt=""
                        decoding="async"
                        draggable="false"
                      />
                      <span v-if="isReplied(msgAt(slot.index))" class="occupant-replied" title="TA 已拆开并回复了你">
                        <img src="/emoji/o_loveletter.png" width="16" height="16" alt="" draggable="false" />
                      </span>
                      <span v-else-if="isMine(msgAt(slot.index))" class="occupant-mine" title="我挂上的祝福">我</span>
                    </span>
                    <span class="occupant-name">{{ msgAt(slot.index).senderName }}</span>
                  </template>
                  <span v-else class="slot-empty"><span class="slot-plus">+</span></span>
                </button>
              </div>
            </transition>
          </template>

          <!-- 满 15 槽位自动翻页：树身左右箭头 + 页码 -->
          <template v-if="ready && totalPages > 1">
            <button
              type="button"
              class="tree-nav prev"
              :disabled="currentPage <= 0"
              aria-label="上一页挂件"
              @click.stop="goPage(-1)"
            >
              ‹
            </button>
            <button
              type="button"
              class="tree-nav next"
              :disabled="currentPage >= totalPages - 1"
              aria-label="下一页挂件"
              @click.stop="goPage(1)"
            >
              ›
            </button>
            <div class="tree-pager" aria-live="polite" @click.stop>
              第 {{ currentPage + 1 }} / {{ totalPages }} 页
            </div>
          </template>
        </div>

        <!-- 图层 4：顶部栏 -->
        <button class="pill-send" type="button" @click="openSendModal">
          <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
          串门
        </button>

        <button class="owner-cap" type="button" @click="openOwnerPanel">
          <span class="owner-avatar">{{ avatarChar }}</span>
          <span class="owner-text">
            <span class="owner-name">{{ tree.ownerName || '圣诞树' }}</span>
            <span class="owner-sub">的圣诞树</span>
          </span>
        </button>

        <button
          class="music-btn"
          :class="{ on: musicOn }"
          type="button"
          :aria-label="musicOn ? '关闭背景八音盒' : '开启背景八音盒'"
          @click="onToggleMusic"
        >
          <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 18V6l10-2v12" />
            <circle cx="6.5" cy="18" r="2.5" />
            <circle cx="16.5" cy="16" r="2.5" />
            <line v-if="!musicOn" x1="4" y1="4" x2="20" y2="20" stroke-width="1.9" />
          </svg>
        </button>

        <button class="menu-btn" type="button" aria-label="更多" @click="menuVisible = true">
          <span></span><span></span><span></span>
        </button>

        <!-- 标题与实时倒计时 -->
        <div class="title" :class="{ 'has-prompt': tree.prompt }">
          <h1 v-if="tree.prompt">{{ tree.prompt }}</h1>
          <h1 v-else>来给我的圣诞树<br />挂个祝福吧</h1>
          <div class="lock-pill" :class="{ open: unlockedNow }">
            <svg v-if="!unlockedNow" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round">
              <rect x="5" y="11" width="14" height="10" rx="2.5" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
            <svg v-else viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round">
              <rect x="5" y="11" width="14" height="10" rx="2.5" />
              <path d="M8 11V8a4 4 0 0 1 8 0" />
            </svg>
            <span v-if="unlockedNow">{{ isOwner ? '平安夜已到，点挂件或下方拆信' : '平安夜已到，树主正在拆信' }}</span>
            <span v-else>距平安夜 20:00 还有 <strong class="lock-clock">{{ countdown.clock }}</strong></span>
          </div>
          <div class="lit-pill">
            <span class="lit-dot" :class="{ on: litLevel > 0 }"></span>
            <span>已挂 {{ messages.length }} 份 · 彩灯{{ LIT_LEVELS[litLevel] }}</span>
          </div>
        </div>

        <!-- 底部操作区：树主 / 访客双套入口 -->
        <div v-if="ready" class="bottom">
          <template v-if="isOwner">
            <!-- 未到平安夜当晚 20:00：只展示生成分享海报，绝不提前露出拆信报告 -->
            <button v-if="!unlockedNow || !messages.length" class="main-btn" type="button" @click="posterVisible = true">
              生成分享海报
            </button>
            <!-- 平安夜当晚到点后：还有未拆来信时主按钮引导拆信，全部拆完后再引导生成拆信报告 -->
            <button v-else-if="unopenedCount > 0" class="main-btn" type="button" @click="openLetters(0, true)">
              拆开平安夜来信 · {{ unopenedCount }} 封未拆
            </button>
            <button v-else class="main-btn" type="button" @click="reportVisible = true">
              生成平安夜拆信报告
            </button>
          </template>
          <button v-else class="main-btn" type="button" @click="guestGreet">
            给 TA 挂个祝福
          </button>

          <div class="sub-actions">
            <template v-if="isOwner">
              <button
                v-if="!unlockedNow"
                class="sub-btn"
                type="button"
                @click="openLetters(0, false)"
              >
                拆信 · {{ countdownShort }}
              </button>
              <button
                v-else-if="messages.length && unopenedCount === 0"
                class="sub-btn"
                type="button"
                @click="openLetters(0, false)"
              >
                重温来信 · {{ messages.length }} 封
              </button>
              <button
                v-if="unlockedNow && messages.length && unopenedCount > 0"
                class="sub-btn accent"
                type="button"
                @click="reportVisible = true"
              >
                拆信报告
              </button>
              <button
                v-if="unlockedNow && messages.length"
                class="sub-btn"
                type="button"
                @click="keepsakeVisible = true"
              >
                纪念长图
              </button>
              <button v-if="unlockedNow && messages.length" class="sub-btn" type="button" @click="posterVisible = true">
                分享海报
              </button>
              <button class="sub-btn" type="button" @click="openDecorModal">布置树</button>
              <button class="sub-btn" type="button" @click="openPasscodeModal">管理口令</button>
            </template>
            <template v-else>
              <button v-if="myReplied.length" class="sub-btn accent" type="button" @click="receiptVisible = true">
                <img class="sub-ico" src="/emoji/o_loveletter.png" alt="" /> TA 回复了你
              </button>
              <button v-else-if="myReceipts.length" class="sub-btn" type="button" @click="receiptVisible = true">
                我的祝福 · {{ myReceipts.length }}
              </button>
              <router-link v-if="myTreeCode" class="sub-btn" :to="`/t/${myTreeCode}`">回到我的树</router-link>
              <router-link v-else class="sub-btn" to="/">我也要种一棵树</router-link>
              <button class="sub-btn" type="button" @click="posterVisible = true">分享海报</button>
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
          <button class="mask-btn" type="button" @click="router.push('/')">返回首页</button>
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
      :tree-code="code"
      @submit="submitMessage"
    />

    <!-- 送完祝福后的裂变确认卡 -->
    <SentModal
      :visible="sentModal.visible"
      :ornament-type="sentModal.ornamentType"
      :anonymous="sentModal.anonymous"
      :owner-name="tree.ownerName"
      :my-tree-code="myTreeCode"
      @close="sentModal.visible = false"
      @poster="posterVisible = true"
    />

    <!-- 树主拆信面板 -->
    <LettersSheet
      :visible="lettersVisible"
      :messages="messages"
      :unlocked="unlockedNow && isOwner"
      :countdown-text="countdown.clock"
      :owner-name="tree.ownerName"
      :tree-code="tree.treeCode"
      :opened-ids="openedIds"
      :initial-message-id="activeLetterId"
      :auto-unseal="autoUnsealNext"
      @close="lettersVisible = false"
      @delete="deleteMessage"
      @reply="replyMessage"
      @opened="onLetterOpened"
      @opened-all="onOpenedAll"
      @report="openReportFromLetters"
      @keepsake="openKeepsakeFromLetters"
    />

    <!-- 分享海报与平安夜当晚解锁后的拆信报告 / 来信纪念长图（未到平安夜当晚绝不挂载） -->
    <PosterModal :visible="posterVisible" :tree="tree" :messages="messages" @close="posterVisible = false" />
    <ReportModal
      v-if="isOwner && unlockedNow"
      :visible="reportVisible"
      :tree="tree"
      :messages="messages"
      @close="reportVisible = false"
    />
    <KeepsakeModal
      v-if="isOwner && unlockedNow"
      :visible="keepsakeVisible"
      :tree="tree"
      :messages="messages"
      @close="keepsakeVisible = false"
    />

    <!-- 访客回执：我挂上的祝福 / TA 回复了我 -->
    <ReceiptModal
      :visible="receiptVisible"
      :receipts="myReceipts"
      :owner-name="tree.ownerName"
      :unlocked="unlockedNow"
      :withdrawing-id="withdrawingId"
      @close="receiptVisible = false"
      @withdraw="withdrawMyMessage"
    />

    <!-- 串门：输入 6 位树号 + 我的树 / 最近逛过快捷直达 -->
    <teleport to="body">
      <transition name="fade">
        <div v-if="sendModalVisible" class="modal-mask" @click.self="sendModalVisible = false">
          <div class="modal-card">
            <p class="modal-eyebrow">去串门</p>
            <h3 class="modal-title">去朋友的圣诞树</h3>
            <p class="modal-desc">输入对方的 6 位树号，直达挂祝福</p>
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
            <button class="modal-primary" type="button" @click="goByCode">前往这棵树</button>

            <div v-if="jumpMyTrees.length" class="jump-group">
              <p class="jump-group-label">我种过的树</p>
              <div class="jump-chips">
                <button v-for="t in jumpMyTrees" :key="t.code" type="button" class="jump-chip" @click="jumpDirect(t.code)">
                  <span>{{ t.ownerName }}</span>
                  <span class="jump-chip-code">{{ t.code }}</span>
                </button>
              </div>
            </div>

            <div v-if="jumpVisitedTrees.length" class="jump-group">
              <p class="jump-group-label">最近逛过</p>
              <div class="jump-chips">
                <button v-for="t in jumpVisitedTrees" :key="t.code" type="button" class="jump-chip" @click="jumpDirect(t.code)">
                  <span>{{ t.ownerName }}</span>
                  <span class="jump-chip-code">{{ t.code }}</span>
                </button>
              </div>
            </div>

            <button class="modal-ghost" type="button" @click="sendModalVisible = false">取消</button>
          </div>
        </div>
      </transition>

      <!-- 口令找回管理权 -->
      <transition name="fade">
        <div v-if="verifyVisible" class="modal-mask" @click.self="verifyVisible = false">
          <div class="modal-card">
            <p class="modal-eyebrow">树主验证</p>
            <h3 class="modal-title">找回管理权</h3>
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
            <p class="modal-eyebrow">树主设置</p>
            <h3 class="modal-title">布置我的圣诞树</h3>

            <p class="decor-label">树主昵称</p>
            <input
              v-model="decorDraft.ownerName"
              class="decor-input"
              type="text"
              maxlength="12"
              placeholder="朋友看到的名字"
              autocomplete="off"
            />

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
                <img :src="t.art" width="36" height="36" :alt="t.name" loading="lazy" decoding="async" />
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

            <p class="decor-label">引导提问<span class="decor-hint">{{ [...decorDraft.prompt].length }}/60</span></p>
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

      <!-- 管理口令：必须先验证原口令 -->
      <transition name="fade">
        <div v-if="passcodeVisible" class="modal-mask" @click.self="passcodeVisible = false">
          <div class="modal-card passcode-card">
            <p class="modal-eyebrow">树主设置</p>
            <h3 class="modal-title">修改管理口令</h3>
            <p class="modal-desc">
              树号 <strong style="color: var(--accent)">{{ tree.treeCode }}</strong> · 修改前需先验证当前口令。
            </p>
            <label class="pass-field-label" for="old-passcode">当前原口令</label>
            <input
              id="old-passcode"
              v-model="oldPasscode"
              class="modal-input code-input"
              type="tel"
              inputmode="numeric"
              maxlength="6"
              placeholder="输入原口令"
              @input="onOldPasscodeInput"
            />
            <label class="pass-field-label" for="new-passcode">设置新口令</label>
            <input
              id="new-passcode"
              v-model="newPasscode"
              class="modal-input code-input"
              type="tel"
              inputmode="numeric"
              maxlength="6"
              placeholder="4~6 位新口令"
              @input="onNewPasscodeInput"
              @keyup.enter="savePasscode"
            />
            <p v-if="passcodeError" class="modal-error">{{ passcodeError }}</p>
            <button class="modal-primary" type="button" :disabled="savingPasscode" @click="savePasscode">
              {{ savingPasscode ? '验证并保存…' : '确认更新口令' }}
            </button>
            <button class="modal-ghost" type="button" @click="passcodeVisible = false">取消</button>
          </div>
        </div>
      </transition>

      <!-- 建树成功欢迎卡：树号备忘 + 一键发海报 / 复制微信邀请文案 -->
      <transition name="fade">
        <div v-if="welcomeVisible" class="modal-mask" @click.self="welcomeVisible = false">
          <div class="modal-card welcome-card">
            <p class="modal-eyebrow">圣诞树已种下</p>
            <h3 class="modal-title">{{ tree.ownerName }} 的圣诞树</h3>
            <div class="welcome-code-box">
              <span class="welcome-code-label">专属 6 位树号</span>
              <strong class="welcome-code-num">{{ tree.treeCode }}</strong>
            </div>
            <p class="modal-desc">
              请记好刚设置的管理口令，换手机或清微信缓存时可随时找回树主身份。
            </p>
            <button class="modal-primary" type="button" @click="welcomeToPoster">
              生成分享海报
            </button>
            <button class="modal-ghost welcome-copy-btn" type="button" @click="copyInviteText">
              复制微信邀请文案（含链接）
            </button>
            <button class="btn btn-quiet welcome-later" type="button" @click="welcomeVisible = false">
              先看看我的树
            </button>
          </div>
        </div>
      </transition>

      <!-- 更多菜单 -->
      <transition name="fade">
        <div v-if="menuVisible" class="modal-mask menu-mask" @click.self="menuVisible = false">
          <div class="menu-sheet">
            <div class="menu-handle"></div>
            <p class="menu-title">{{ tree.ownerName }} 的圣诞树 · 树号 {{ tree.treeCode }}</p>
            <button class="menu-item" type="button" @click="copyInviteText">
              <span>复制微信邀请文案（带树号与链接）</span><span class="menu-hint">发群里</span>
            </button>
            <button class="menu-item" type="button" @click="copyText(tree.treeCode, '树号已复制')">
              <span>复制树号</span><span class="menu-hint">{{ tree.treeCode }}</span>
            </button>
            <button class="menu-item" type="button" @click="copyText(pageUrl, '链接已复制，去微信发给朋友吧')">
              <span>复制这棵树的链接</span><span class="menu-hint">发微信</span>
            </button>
            <button v-if="!isOwner" class="menu-item" type="button" @click="openVerifyModal">
              <span>我是树主 · 口令找回管理权</span><span class="menu-hint">换设备</span>
            </button>
            <button v-if="isOwner" class="menu-item" type="button" @click="openDecorModal">
              <span>布置我的树 · 树顶 / 皮肤 / 提问</span><span class="menu-hint">{{ theme.name }}</span>
            </button>
            <button v-if="isOwner" class="menu-item" type="button" @click="openPasscodeModal">
              <span>管理口令</span><span class="menu-hint">修改</span>
            </button>
            <button class="menu-item" type="button" @click="onToggleMusic">
              <span>八音盒背景乐</span><span class="menu-hint">{{ musicOn ? '开启 ♪' : '关闭' }}</span>
            </button>
            <button v-if="!isOwner && myTreeCode" class="menu-item" type="button" @click="jumpDirect(myTreeCode)">
              <span>回到我的圣诞树</span><span class="menu-hint">树号 {{ myTreeCode }}</span>
            </button>
            <button v-else-if="!isOwner" class="menu-item" type="button" @click="goHome">
              <span>我也要种一棵圣诞树</span><span class="menu-hint">去首页</span>
            </button>
            <button class="menu-close" type="button" @click="menuVisible = false">关闭</button>
          </div>
        </div>
      </transition>
    </teleport>

    <ToastHost />
  </div>
</template>

<script setup>
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import SnowCanvas from '../components/SnowCanvas.vue';
import ToastHost from '../components/ToastHost.vue';
import WriteSheet from '../components/WriteSheet.vue';
import SentModal from '../components/SentModal.vue';
import LettersSheet from '../components/LettersSheet.vue';
import PosterModal from '../components/PosterModal.vue';
import ReportModal from '../components/ReportModal.vue';
import KeepsakeModal from '../components/KeepsakeModal.vue';
import ReceiptModal from '../components/ReceiptModal.vue';

const Fireworks = defineAsyncComponent(() => import('../components/Fireworks.vue'));
import { api } from '../lib/api.js';
import { preloadCapture } from '../lib/capture.js';
import { TOPPERS, getOrnament, getTopper } from '../lib/ornaments.js';
import { SLOTS, SLOT_COUNT } from '../lib/slots.js';
import { THEMES, PROMPT_PRESETS, getTheme } from '../lib/themes.js';
import {
  clearWriteDraft,
  getCabinLight,
  getMyFirstTreeCode,
  getMyTrees,
  getOpenedIds,
  getOwnerToken,
  getReceiptTokenById,
  getReceipts,
  getVisitedTrees,
  markMessageOpened,
  recordVisitedTree,
  removeOwnerToken,
  removeReceipt,
  saveMyTree,
  saveOwnerToken,
  saveReceipt,
  saveWriteDraft,
  setCabinLight,
  setVerifiedFlag,
} from '../lib/store.js';
import { formatCountdown } from '../lib/time.js';
import { showToast } from '../lib/toast.js';
import { isMusicPlaying, startMusic, stopMusic } from '../lib/music.js';

const route = useRoute();
const router = useRouter();
const snowRef = ref(null);

const code = computed(() => String(route.params.code || ''));

/* ---------- 彩灯点亮：满 3 个亮一层，满 8 个亮两层，满 15 个全亮 + 流星 ---------- */
const LIT_LEVELS = ['微亮', '半亮', '渐满', '全亮'];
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
  if (n >= 15) return 3;
  if (n >= 8) return 2;
  if (n >= 3) return 1;
  return 0;
});

/* ---------------- 舞台缩放与背景 cover 坐标换算 ---------------- */
const stageRef = ref(null);
const u = ref(0.5);
const stageW = ref(375);
const stageH = ref(667);
let resizeObserver = null;

function updateScale() {
  const el = stageRef.value;
  if (!el) return;
  stageW.value = el.clientWidth || 375;
  stageH.value = el.clientHeight || 667;
  u.value = Math.min(stageW.value / 750, stageH.value / 1334);
}

// 换算 750x1334 背景 SVG 上的矩形到当前舞台像素（适配任意全面屏比例的 object-fit: cover）
function bgRectStyle(x, y, w, h) {
  const scale = Math.max(stageW.value / 750, stageH.value / 1334);
  const ox = (stageW.value - 750 * scale) / 2;
  const oy = (stageH.value - 1334 * scale) / 2;
  return {
    left: `${(ox + x * scale).toFixed(1)}px`,
    top: `${(oy + y * scale).toFixed(1)}px`,
    width: `${(w * scale).toFixed(1)}px`,
    height: `${(h * scale).toFixed(1)}px`,
  };
}

/* ---------- 轻交互彩蛋 1：小木屋窗户开关灯 ---------- */
const cabinLit = ref(getCabinLight());
const cabinHitStyle = computed(() => bgRectStyle(42, 1006, 166, 78));
const cabinWinLeftStyle = computed(() => bgRectStyle(57.5, 1025, 32.2, 28.6));
const cabinWinRightStyle = computed(() => bgRectStyle(159.6, 1025, 32.2, 28.6));
const cabinGlowStyle = computed(() => bgRectStyle(10, 992, 232, 148));

function toggleCabinLight() {
  cabinLit.value = !cabinLit.value;
  setCabinLight(cabinLit.value);
}

/* ---------- 轻交互彩蛋 2：点圣诞树空白处轻晃 + 飘雪短暂加速 ---------- */
const treeShaking = ref(false);
let shakeTimer = 0;

function onTreeBlankClick() {
  snowRef.value?.gust();
  if (treeShaking.value) return;
  treeShaking.value = true;
  clearTimeout(shakeTimer);
  shakeTimer = setTimeout(() => {
    treeShaking.value = false;
  }, 620);
}

/* ---------------- 数据与分页状态 ---------------- */
const loading = ref(true);
const loadError = ref('');
const tree = ref({ treeCode: code.value, ownerName: '', topperType: 'snowman' });
const messages = ref([]);
const isOwner = ref(false);
const serverUnlocked = ref(false);
const unlockTime = ref('');
const maxLength = ref(2000);
const slotsPerPage = ref(SLOT_COUNT);
const maxSlots = ref(SLOT_COUNT * 20);
const openSlots = ref(SLOT_COUNT);
const serverPageCount = ref(1);
const voiceMaxSec = ref(30);
let serverOffset = 0;
let idlePreloaded = false;
const ready = computed(() => !loadError.value && Boolean(tree.value.ownerName));

const topper = computed(() => getTopper(tree.value.topperType));
const theme = computed(() => getTheme(tree.value.theme));
const avatarChar = computed(() => (tree.value.ownerName || '圣').slice(0, 1));
const myTreeCode = computed(() => (isOwner.value ? '' : getMyFirstTreeCode(code.value)));

/* ---------- 分页 ---------- */
const currentPage = ref(0);
const pageSlideName = ref('page-next');

const totalPages = computed(() => {
  const per = slotsPerPage.value;
  const maxSlot = messages.value.reduce((mx, m) => Math.max(mx, m.slotIndex), -1);
  const byMax = Math.floor(Math.max(0, maxSlot) / per) + 1;
  const byOpen = Math.ceil(openSlots.value / per);
  return Math.max(1, serverPageCount.value, byMax, byOpen);
});

watch(totalPages, (tp) => {
  if (currentPage.value >= tp) currentPage.value = Math.max(0, tp - 1);
});

function goPage(delta) {
  const next = currentPage.value + delta;
  if (next < 0 || next >= totalPages.value) return;
  pageSlideName.value = delta > 0 ? 'page-next' : 'page-prev';
  currentPage.value = next;
}

let touchStartX = 0;
let touchStartY = 0;
function onTreeTouchStart(e) {
  const t = e.touches?.[0];
  if (!t) return;
  touchStartX = t.clientX;
  touchStartY = t.clientY;
}
function onTreeTouchEnd(e) {
  if (totalPages.value <= 1) return;
  const t = e.changedTouches?.[0];
  if (!t) return;
  const dx = t.clientX - touchStartX;
  const dy = t.clientY - touchStartY;
  if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.4) {
    goPage(dx < 0 ? 1 : -1);
  }
}

/* ---------- 树主未拆 / 已拆状态 ---------- */
const openedIds = ref([]);
const openedSet = computed(() => new Set(openedIds.value));
const unopenedCount = computed(() => messages.value.filter((m) => !openedSet.value.has(m.id)).length);

function isUnopenedForOwner(m) {
  return Boolean(m) && isOwner.value && unlockedNow.value && !openedSet.value.has(m.id);
}

function onLetterOpened(id) {
  if (!id || openedSet.value.has(id)) return;
  markMessageOpened(code.value, id);
  openedIds.value = [...openedIds.value, id];
}

function onOpenedAll() {
  const next = new Set(openedIds.value);
  for (const m of messages.value) {
    if (m.id && !next.has(m.id)) {
      markMessageOpened(code.value, m.id);
      next.add(m.id);
    }
  }
  openedIds.value = [...next];
}

/* ---------- 访客回执与"我挂的祝福" ---------- */
const myReceipts = ref([]);
const myReplied = computed(() => myReceipts.value.filter((r) => r.replied));
const repliedIds = computed(() => new Set(myReplied.value.map((r) => r.id)));
const mySentIds = computed(() => new Set(myReceipts.value.map((r) => r.id)));
const receiptVisible = ref(false);
function isReplied(m) {
  return Boolean(m) && repliedIds.value.has(m.id);
}
function isMine(m) {
  return !isOwner.value && Boolean(m) && mySentIds.value.has(m.id);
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

watch(
  () => tree.value.ownerName,
  (name) => {
    if (name) document.title = `${name} 的圣诞树 · 树号 ${code.value}`;
  }
);

/* ---------------- 到点烟花 ---------------- */
const fireworksOn = ref(false);
const seenUnlocked = ref(false);

/* ---------------- 服务端时间 + 实时倒计时 ---------------- */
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
    if (data.slotsPerPage || data.slotCount) slotsPerPage.value = data.slotsPerPage || data.slotCount;
    if (data.maxSlots) maxSlots.value = data.maxSlots;
    if (data.openSlots) openSlots.value = data.openSlots;
    if (data.pageCount) serverPageCount.value = data.pageCount;
    if (data.voiceMaxSec) voiceMaxSec.value = data.voiceMaxSec;
    if (data.serverTime) serverOffset = new Date(data.serverTime).getTime() - Date.now();
    if (token && !data.isOwner) removeOwnerToken(code.value);
    if (data.isOwner) {
      saveMyTree(data.tree);
      openedIds.value = getOpenedIds(code.value);
    } else if (data.tree?.ownerName) {
      recordVisitedTree(data.tree);
    }
    loadError.value = '';
    loadReceipts();
    if (!idlePreloaded) {
      idlePreloaded = true;
      preloadCapture();
    }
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

function globalSlot(localIndex) {
  return currentPage.value * slotsPerPage.value + localIndex;
}

function msgAt(localIndex) {
  return msgMap.value.get(globalSlot(localIndex)) || null;
}

/* ---------------- 挂祝福 + 裂变确认卡 ---------------- */
const writeVisible = ref(false);
const writeSlot = ref(0);
const submitting = ref(false);
const sentModal = reactive({ visible: false, ornamentType: 'gift', anonymous: false });

function findFirstEmptyGlobalSlot() {
  const limit = Math.min(maxSlots.value, openSlots.value);
  for (let i = 0; i < limit; i += 1) {
    if (!msgMap.value.has(i)) return i;
  }
  return -1;
}

function guestGreet() {
  const idx = findFirstEmptyGlobalSlot();
  if (idx < 0) {
    showToast('这棵树已经挂满啦，去种一棵自己的圣诞树吧');
    return;
  }
  const targetPage = Math.floor(idx / slotsPerPage.value);
  if (targetPage !== currentPage.value) {
    pageSlideName.value = targetPage > currentPage.value ? 'page-next' : 'page-prev';
    currentPage.value = targetPage;
  }
  writeSlot.value = idx;
  writeVisible.value = true;
}

function slotLabel(slot) {
  const gIdx = globalSlot(slot.index);
  const m = msgAt(slot.index);
  if (!m) return `第 ${gIdx + 1} 个空位，挂个祝福`;
  if (isReplied(m)) return `${m.senderName} 挂的祝福，TA 已回复你`;
  if (isMine(m)) return `我挂的祝福，点击查看`;
  if (isUnopenedForOwner(m)) return `${m.senderName} 挂的祝福，点击拆信`;
  return `${m.senderName} 挂的祝福`;
}

function onSlotClick(slot) {
  const gIdx = globalSlot(slot.index);
  const existing = msgMap.value.get(gIdx);
  if (existing) {
    if (!isOwner.value && (isReplied(existing) || isMine(existing))) {
      receiptVisible.value = true;
      return;
    }
    if (isOwner.value && unlockedNow.value) {
      openLetters(existing.id, true);
    } else if (isOwner.value) {
      showToast('祝福还锁着，平安夜 20:00 准时开启');
    } else if (existing.anonymous) {
      showToast('这里有一份匿名祝福，挑个空位挂吧');
    } else {
      showToast(`这里是「${existing.senderName}」的祝福，挑个空位挂吧`);
    }
    return;
  }
  writeSlot.value = gIdx;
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
    if (data.receiptToken) saveReceipt(code.value, data.message?.id, data.receiptToken);
    clearWriteDraft(code.value);
    writeVisible.value = false;
    await load(true);
    const postedPage = Math.floor(payload.slotIndex / slotsPerPage.value);
    if (postedPage >= 0 && postedPage < totalPages.value) currentPage.value = postedPage;
    if (!isOwner.value) {
      sentModal.ornamentType = payload.ornamentType || 'gift';
      sentModal.anonymous = Boolean(payload.anonymous);
      sentModal.visible = true;
    } else {
      showToast('已挂上枝头，平安夜 20:00 开启');
    }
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
const activeLetterId = ref(0);
const autoUnsealNext = ref(false);

function openLetters(msgId = 0, autoUnseal = false) {
  activeLetterId.value = msgId || 0;
  autoUnsealNext.value = Boolean(autoUnseal);
  lettersVisible.value = true;
}

function openReportFromLetters() {
  if (!isOwner.value || !unlockedNow.value) return;
  lettersVisible.value = false;
  reportVisible.value = true;
}

function openKeepsakeFromLetters() {
  if (!isOwner.value || !unlockedNow.value) return;
  lettersVisible.value = false;
  keepsakeVisible.value = true;
}

async function deleteMessage(id) {
  try {
    await api.deleteMessage(code.value, id, getOwnerToken(code.value));
    removeReceipt(code.value, id);
    showToast('已将该挂件拆下');
    await load(true);
  } catch (err) {
    showToast(err?.message || '拆卸失败，请稍后再试');
  }
}

/* ---------------- 访客撤回重挂（仅解锁前） ---------------- */
const withdrawingId = ref(0);

async function withdrawMyMessage(r) {
  if (withdrawingId.value || !r?.id) return;
  const receiptToken = getReceiptTokenById(code.value, r.id);
  if (!receiptToken) {
    showToast('本机缺少回执凭证，无法撤回');
    return;
  }
  withdrawingId.value = r.id;
  try {
    await api.withdrawMessage(code.value, r.id, receiptToken);
    removeReceipt(code.value, r.id);
    // 自动将原祝福内容存回草稿，方便访客改完错别字立刻重挂
    saveWriteDraft(code.value, {
      ornamentType: r.ornamentType || 'ball',
      paper: r.paper || 'kraft',
      content: r.content || '',
      songTitle: r.song?.title || '',
      songArtist: r.song?.artist || '',
      songLyric: r.song?.lyric || '',
    });
    receiptVisible.value = false;
    await load(true);
    showToast('已撤回，为你保留了原草稿');
    if (typeof r.slotIndex === 'number' && !msgMap.value.has(r.slotIndex)) {
      writeSlot.value = r.slotIndex;
      writeVisible.value = true;
    }
  } catch (err) {
    showToast(err?.message || '撤回失败，请稍后再试');
  } finally {
    withdrawingId.value = 0;
  }
}

/* ---------------- 海报 / 拆信报告 ---------------- */
const posterVisible = ref(false);
const reportVisible = ref(false);
const keepsakeVisible = ref(false);

/* ---------------- 串门弹窗 ---------------- */
const sendModalVisible = ref(false);
const jumpCode = ref('');
const jumpMyTrees = ref([]);
const jumpVisitedTrees = ref([]);

function openSendModal() {
  jumpCode.value = '';
  const mine = getMyTrees().filter((t) => t.code && t.code !== code.value);
  const mineSet = new Set(mine.map((t) => t.code));
  jumpMyTrees.value = mine.slice(0, 4);
  jumpVisitedTrees.value = getVisitedTrees()
    .filter((t) => t.code && t.code !== code.value && !mineSet.has(t.code))
    .slice(0, 6);
  sendModalVisible.value = true;
}
function jumpDirect(target) {
  sendModalVisible.value = false;
  menuVisible.value = false;
  router.push(`/t/${target}`);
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
    verifyError.value = '口令需为 4~6 位数字';
    return;
  }
  verifying.value = true;
  verifyError.value = '';
  try {
    const data = await api.verifyOwner(code.value, verifyCode.value);
    saveOwnerToken(code.value, data.ownerToken);
    setVerifiedFlag(code.value);
    verifyVisible.value = false;
    showToast('已找回树主管理权');
    await load(true);
    if (unlockedNow.value) openLetters(0);
  } catch (err) {
    verifyError.value = err?.message || '校验失败，请稍后再试';
  } finally {
    verifying.value = false;
  }
}

/* ---------------- 树主：布置树 ---------------- */
const decorVisible = ref(false);
const decorDraft = reactive({ ownerName: '', topperType: 'snowman', theme: 'aurora', prompt: '' });
const savingDecor = ref(false);

function openDecorModal() {
  menuVisible.value = false;
  decorDraft.ownerName = tree.value.ownerName || '';
  decorDraft.topperType = tree.value.topperType || 'snowman';
  decorDraft.theme = tree.value.theme || 'aurora';
  decorDraft.prompt = tree.value.prompt || '';
  decorVisible.value = true;
}

async function saveDecor() {
  if (savingDecor.value) return;
  const cleanName = decorDraft.ownerName.trim();
  if (!cleanName) {
    showToast('树主昵称不能为空');
    return;
  }
  savingDecor.value = true;
  try {
    const data = await api.updateTree(
      code.value,
      {
        ownerName: cleanName,
        topperType: decorDraft.topperType,
        theme: decorDraft.theme,
        prompt: decorDraft.prompt.trim(),
      },
      getOwnerToken(code.value)
    );
    tree.value = { ...tree.value, ...data.tree };
    saveMyTree(data.tree);
    decorVisible.value = false;
    showToast('圣诞树布置已更新');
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
    showToast('回应已送出，TA 再来时就能看到');
  } catch (err) {
    showToast(err?.message || '回应失败，请稍后再试');
  } finally {
    replyingId.value = 0;
  }
}

/* ---------------- 树主：管理口令（需校验原口令） ---------------- */
const passcodeVisible = ref(false);
const oldPasscode = ref('');
const newPasscode = ref('');
const passcodeError = ref('');
const savingPasscode = ref(false);

function openPasscodeModal() {
  menuVisible.value = false;
  oldPasscode.value = '';
  newPasscode.value = '';
  passcodeError.value = '';
  passcodeVisible.value = true;
}
function onOldPasscodeInput(e) {
  oldPasscode.value = String(e.target.value || '').replace(/\D/g, '').slice(0, 6);
  passcodeError.value = '';
}
function onNewPasscodeInput(e) {
  newPasscode.value = String(e.target.value || '').replace(/\D/g, '').slice(0, 6);
  passcodeError.value = '';
}
async function savePasscode() {
  if (savingPasscode.value) return;
  if (!/^\d{4,6}$/.test(oldPasscode.value)) {
    passcodeError.value = '请先输入 4~6 位当前原口令';
    return;
  }
  if (!/^\d{4,6}$/.test(newPasscode.value)) {
    passcodeError.value = '新口令需为 4~6 位数字';
    return;
  }
  if (oldPasscode.value === newPasscode.value) {
    passcodeError.value = '新口令不能与原口令相同';
    return;
  }
  savingPasscode.value = true;
  passcodeError.value = '';
  try {
    const data = await api.updateTree(
      code.value,
      { oldPasscode: oldPasscode.value, passcode: newPasscode.value },
      getOwnerToken(code.value)
    );
    if (data.ownerToken) saveOwnerToken(code.value, data.ownerToken);
    passcodeVisible.value = false;
    showToast('口令已更新，旧设备需重新验证');
  } catch (err) {
    passcodeError.value = err?.message || '修改失败，请稍后再试';
  } finally {
    savingPasscode.value = false;
  }
}

/* ---------------- 建树欢迎卡 & 微信邀请文案 ---------------- */
const welcomeVisible = ref(false);

function welcomeToPoster() {
  welcomeVisible.value = false;
  posterVisible.value = true;
}

function copyInviteText() {
  const name = tree.value.ownerName ? `${tree.value.ownerName}的` : '我的';
  const topic = tree.value.prompt ? `「${tree.value.prompt}」\n` : '';
  const text = `${topic}我种了一棵${name}圣诞树（树号 ${code.value}），来帮我挂个祝福吧，留言先保密，平安夜 20:00 才拆开：\n${pageUrl.value}`;
  welcomeVisible.value = false;
  copyText(text, '邀请文案已复制，去微信粘贴给朋友或群聊吧');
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
    document.removeEventListener('click', start);
  };
  firstGestureHandler = start;
  document.addEventListener('pointerdown', start, { passive: true });
  document.addEventListener('touchstart', start, { passive: true });
  document.addEventListener('click', start, { passive: true });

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

onMounted(() => {
  updateScale();
  resizeObserver = new ResizeObserver(updateScale);
  if (stageRef.value) resizeObserver.observe(stageRef.value);
  if (route.query.welcome === '1') {
    welcomeVisible.value = true;
    router.replace({ path: route.path, query: {} });
  }
  load();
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
  clearTimeout(shakeTimer);
  resizeObserver?.disconnect();
  abortController?.abort();
  stopMusic();
  if (firstGestureHandler) {
    document.removeEventListener('pointerdown', firstGestureHandler);
    document.removeEventListener('touchstart', firstGestureHandler);
    document.removeEventListener('click', firstGestureHandler);
  }
});

watch(
  () => route.params.code,
  (next, prev) => {
    if (next && next !== prev) {
      isOwner.value = false;
      messages.value = [];
      myReceipts.value = [];
      openedIds.value = [];
      currentPage.value = 0;
      seenUnlocked.value = false;
      unlockTime.value = '';
      load();
    }
  }
);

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
  background: #060a14;
  overflow: hidden;
}

.stage {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--bg);
  user-select: none;
  touch-action: manipulation;
}

@media (min-width: 560px) and (min-height: 680px) {
  .stage {
    width: min(430px, calc(100dvh * 9 / 16));
    height: auto;
    aspect-ratio: 9 / 16;
    border-radius: 26px;
    box-shadow: 0 28px 80px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(236, 228, 214, 0.1);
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

/* ---------- 小木屋窗户灯光开关 ---------- */
.cabin-dim {
  position: absolute;
  z-index: 2;
  pointer-events: none;
  border-radius: 50%;
  background: radial-gradient(ellipse at center, rgba(6, 12, 26, 0.62) 0%, rgba(6, 12, 26, 0) 70%);
  opacity: 0;
  transition: opacity 0.35s ease;
}
.cabin-pane {
  position: absolute;
  z-index: 2;
  pointer-events: none;
  border-radius: 3px;
  background: #171822;
  box-shadow: inset 0 0 4px rgba(0, 0, 0, 0.8);
  opacity: 0;
  transition: opacity 0.3s ease;
}
.cabin-dim.off,
.cabin-pane.off {
  opacity: 0.92;
}
.cabin-hit {
  position: absolute;
  z-index: 5;
  background: transparent;
  border-radius: 8px;
}

/* ---------- 逻辑画布 ---------- */
.frame {
  position: absolute;
  left: 50%;
  top: 0;
  width: calc(var(--u) * 750);
  height: 100%;
  transform: translateX(-50%);
  z-index: 3;
}

.tree-zone {
  position: absolute;
  left: 50%;
  top: calc(var(--u) * 420);
  width: calc(var(--u) * 505);
  height: calc(var(--u) * 720);
  transform: translateX(-50%);
  transform-origin: 50% 94%;
  z-index: 3;
  cursor: pointer;
}
.tree-zone.is-shaking {
  animation: tree-sway 0.58s cubic-bezier(0.36, 0.07, 0.19, 0.97);
}
@keyframes tree-sway {
  0%,
  100% {
    transform: translateX(-50%) rotate(0deg);
  }
  22% {
    transform: translateX(-50%) rotate(-1.35deg);
  }
  48% {
    transform: translateX(-50%) rotate(1.1deg);
  }
  74% {
    transform: translateX(-50%) rotate(-0.55deg);
  }
}

.layer-tree {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  z-index: 3;
  pointer-events: none;
}

.layer-topper {
  position: absolute;
  left: 50%;
  top: calc(var(--u) * -22);
  width: 26%;
  height: auto;
  transform: translateX(-50%);
  z-index: 5;
  pointer-events: none;
}

.slots-layer {
  position: absolute;
  inset: 0;
  z-index: 6;
}
.page-next-enter-active,
.page-next-leave-active,
.page-prev-enter-active,
.page-prev-leave-active {
  transition: opacity 0.2s ease, transform 0.2s var(--ease);
}
.page-next-enter-from {
  opacity: 0;
  transform: translateX(calc(var(--u) * 18));
}
.page-next-leave-to {
  opacity: 0;
  transform: translateX(calc(var(--u) * -18));
}
.page-prev-enter-from {
  opacity: 0;
  transform: translateX(calc(var(--u) * -18));
}
.page-prev-leave-to {
  opacity: 0;
  transform: translateX(calc(var(--u) * 18));
}

/* ---------- 树身左右翻页 ---------- */
.tree-nav {
  position: absolute;
  top: 52%;
  transform: translateY(-50%);
  z-index: 8;
  width: calc(var(--u) * 56);
  height: calc(var(--u) * 76);
  border-radius: calc(var(--u) * 16);
  background: rgba(11, 18, 32, 0.72);
  border: 1px solid rgba(236, 228, 214, 0.2);
  color: var(--text);
  font-size: calc(var(--u) * 36);
  line-height: 1;
  display: grid;
  place-items: center;
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.tree-nav.prev {
  left: calc(var(--u) * -86);
}
.tree-nav.next {
  right: calc(var(--u) * -86);
}
.tree-nav:active:not(:disabled) {
  transform: translateY(-50%) scale(0.94);
}
.tree-nav:disabled {
  opacity: 0.24;
  cursor: default;
}

.tree-pager {
  position: absolute;
  left: 50%;
  bottom: calc(var(--u) * -48);
  transform: translateX(-50%);
  z-index: 8;
  height: calc(var(--u) * 38);
  padding: 0 calc(var(--u) * 18);
  border-radius: 999px;
  background: rgba(11, 18, 32, 0.78);
  border: 1px solid rgba(236, 228, 214, 0.16);
  display: inline-flex;
  align-items: center;
  color: var(--text-2);
  font-size: calc(var(--u) * 18);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  pointer-events: none;
}

/* ---------- 顶部栏（高不透明底色，不用重度毛玻璃，滑动与动画更稳） ---------- */
.pill-send {
  position: absolute;
  left: calc(var(--u) * 26);
  top: calc(var(--u) * 36 + env(safe-area-inset-top) * 0.5);
  z-index: 10;
  height: calc(var(--u) * 56);
  padding: 0 calc(var(--u) * 22);
  border-radius: calc(var(--u) * 18);
  background: rgba(11, 18, 32, 0.78);
  border: 1px solid rgba(236, 228, 214, 0.18);
  display: flex;
  align-items: center;
  gap: calc(var(--u) * 8);
  color: var(--text);
  font-size: calc(var(--u) * 22);
  pointer-events: auto;
}
.pill-send:active {
  transform: scale(0.97);
}
.pill-send svg {
  color: var(--accent);
}

.owner-cap {
  position: absolute;
  left: 50%;
  top: calc(var(--u) * 36 + env(safe-area-inset-top) * 0.5);
  transform: translateX(-50%);
  z-index: 9;
  height: calc(var(--u) * 56);
  max-width: calc(var(--u) * 296);
  padding: 0 calc(var(--u) * 20) 0 calc(var(--u) * 8);
  border-radius: calc(var(--u) * 28);
  background: rgba(11, 18, 32, 0.78);
  border: 1px solid rgba(236, 228, 214, 0.18);
  display: flex;
  align-items: center;
  gap: calc(var(--u) * 10);
}
.owner-avatar {
  width: calc(var(--u) * 40);
  height: calc(var(--u) * 40);
  border-radius: 50%;
  flex: none;
  display: grid;
  place-items: center;
  background: var(--text);
  color: var(--on-paper);
  font-weight: 600;
  font-size: calc(var(--u) * 20);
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
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: calc(var(--u) * 150);
}
.owner-sub {
  font-size: calc(var(--u) * 18);
  color: var(--text-2);
}

.music-btn {
  position: absolute;
  right: calc(var(--u) * 92);
  top: calc(var(--u) * 36 + env(safe-area-inset-top) * 0.5);
  z-index: 10;
  width: calc(var(--u) * 56);
  height: calc(var(--u) * 56);
  border-radius: calc(var(--u) * 18);
  background: rgba(11, 18, 32, 0.78);
  border: 1px solid rgba(236, 228, 214, 0.18);
  display: grid;
  place-items: center;
  color: var(--text-3);
  font-size: calc(var(--u) * 24);
  transition: color 0.18s ease, border-color 0.18s ease, transform 0.15s ease;
}
.music-btn:active {
  transform: scale(0.95);
}
.music-btn.on {
  color: var(--accent);
  border-color: rgba(214, 180, 124, 0.4);
}

.menu-btn {
  position: absolute;
  right: calc(var(--u) * 26);
  top: calc(var(--u) * 36 + env(safe-area-inset-top) * 0.5);
  z-index: 10;
  width: calc(var(--u) * 56);
  height: calc(var(--u) * 56);
  border-radius: calc(var(--u) * 18);
  background: rgba(11, 18, 32, 0.78);
  border: 1px solid rgba(236, 228, 214, 0.18);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: calc(var(--u) * 5);
}
.menu-btn span {
  width: calc(var(--u) * 5);
  height: calc(var(--u) * 5);
  border-radius: 50%;
  background: var(--text);
  opacity: 0.85;
}

/* ---------- 标题与实时倒计时 ---------- */
.title {
  position: absolute;
  left: 0;
  top: calc(var(--u) * 124);
  width: 100%;
  z-index: 8;
  text-align: center;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.title h1 {
  margin: 0;
  max-width: calc(var(--u) * 500);
  font-family: var(--font-serif);
  font-weight: 600;
  font-size: calc(var(--u) * 44);
  line-height: calc(var(--u) * 56);
  letter-spacing: calc(var(--u) * 1.5);
  color: #f3ece0;
  text-shadow: 0 1px 4px rgba(5, 10, 22, 0.9), 0 calc(var(--u) * 3) calc(var(--u) * 16) rgba(5, 10, 22, 0.75);
}
.title.has-prompt {
  top: calc(var(--u) * 114);
}
.title.has-prompt h1 {
  max-width: calc(var(--u) * 484);
  font-size: calc(var(--u) * 33);
  line-height: calc(var(--u) * 46);
  letter-spacing: calc(var(--u) * 0.6);
  padding: 0 calc(var(--u) * 12);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.lock-pill {
  display: inline-flex;
  align-items: center;
  gap: calc(var(--u) * 8);
  margin-top: calc(var(--u) * 12);
  height: calc(var(--u) * 42);
  padding: 0 calc(var(--u) * 20);
  border-radius: 999px;
  background: rgba(11, 18, 32, 0.78);
  border: 1px solid rgba(236, 228, 214, 0.16);
  color: var(--text-2);
  font-size: calc(var(--u) * 18);
  font-variant-numeric: tabular-nums;
}
.lock-clock {
  color: var(--accent);
  font-weight: 600;
  letter-spacing: 0.02em;
}
.lock-pill.open {
  color: var(--accent);
  border-color: rgba(214, 180, 124, 0.42);
  background: rgba(18, 24, 38, 0.86);
}

.lit-pill {
  display: inline-flex;
  align-items: center;
  gap: calc(var(--u) * 8);
  margin-top: calc(var(--u) * 8);
  height: calc(var(--u) * 32);
  padding: 0 calc(var(--u) * 14);
  border-radius: 999px;
  background: rgba(11, 18, 32, 0.56);
  border: 1px solid rgba(236, 228, 214, 0.1);
  color: var(--text-2);
  font-size: calc(var(--u) * 16);
  font-variant-numeric: tabular-nums;
}
.lit-dot {
  width: calc(var(--u) * 8);
  height: calc(var(--u) * 8);
  border-radius: 50%;
  background: rgba(236, 228, 214, 0.3);
}
.lit-dot.on {
  background: var(--accent);
}

/* ---------- 彩灯层（位于 .tree-zone 内：树枝之上 z=4，挂件与署名之下 z=6） ---------- */
.lights {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 4;
  pointer-events: none;
}
.bulb {
  position: absolute;
  width: calc(var(--u) * 9);
  height: calc(var(--u) * 9);
  margin: calc(var(--u) * -4.5) 0 0 calc(var(--u) * -4.5);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.16);
  opacity: 0.3;
  transition: opacity 0.5s ease;
}
.lights[data-level='0'] .bulb:nth-child(-n + 3),
.lights[data-level='1'] .bulb:nth-child(-n + 15),
.lights[data-level='2'] .bulb:nth-child(-n + 21),
.lights[data-level='3'] .bulb {
  background: #f5dda9;
  box-shadow: 0 0 calc(var(--u) * 10) rgba(245, 210, 140, 0.8);
  opacity: 0.92;
  animation: bulb-twinkle 3s ease-in-out infinite;
}
.bulb:nth-child(3n) {
  animation-delay: 0.6s !important;
}
.bulb:nth-child(3n + 1) {
  animation-delay: 1.4s !important;
}
@keyframes bulb-twinkle {
  50% {
    opacity: 0.45;
  }
}

.meteor {
  position: absolute;
  left: 70%;
  top: -8%;
  width: calc(var(--u) * 110);
  height: calc(var(--u) * 2);
  background: linear-gradient(90deg, rgba(255, 255, 255, 0), #f5e6c8);
  border-radius: 999px;
  transform: rotate(28deg);
  animation: meteor 7s ease-in 1.2s infinite;
  opacity: 0;
}
.meteor.m2 {
  left: 22%;
  top: -4%;
  animation-delay: 4.2s;
  animation-duration: 8s;
}
@keyframes meteor {
  0% {
    opacity: 0;
    transform: translate(0, 0) rotate(28deg);
  }
  4% {
    opacity: 0.9;
  }
  14% {
    opacity: 0;
    transform: translate(calc(var(--u) * -220), calc(var(--u) * 420)) rotate(28deg);
  }
  100% {
    opacity: 0;
  }
}

/* ---------- 槽位与挂件 ---------- */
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
  width: calc(var(--u) * 52);
  height: calc(var(--u) * 52);
  border-radius: 50%;
  border: 1px dashed rgba(236, 228, 214, 0.44);
  background: rgba(10, 18, 32, 0.24);
  display: grid;
  place-items: center;
  transition: transform 0.15s ease, border-color 0.15s ease, background-color 0.15s ease;
}
.slot-plus {
  font-size: calc(var(--u) * 28);
  font-weight: 300;
  line-height: 1;
  color: rgba(236, 228, 214, 0.72);
  transform: translateY(calc(var(--u) * -1));
}
.slot:active .slot-empty {
  transform: scale(0.92);
  border-color: var(--accent);
  background: rgba(214, 180, 124, 0.2);
}

.occupant {
  position: relative;
  width: calc(var(--u) * 56);
  height: calc(var(--u) * 56);
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgba(14, 22, 38, 0.52);
  border: calc(var(--u) * 1.6) solid rgba(236, 228, 214, 0.56);
  transition: transform 0.16s ease;
}
.slot:active .occupant {
  transform: scale(0.93);
}
/* 树主未拆状态：克制的暖金呼吸光晕（仅合成层 transform + opacity，不刷 box-shadow） */
.occupant.is-unopened {
  border-color: rgba(236, 200, 132, 0.92);
}
.occupant.is-unopened::after {
  content: '';
  position: absolute;
  inset: calc(var(--u) * -7);
  border-radius: 50%;
  border: calc(var(--u) * 2) solid rgba(236, 198, 124, 0.72);
  background: radial-gradient(circle, rgba(236, 198, 124, 0.26) 0%, rgba(236, 198, 124, 0) 72%);
  pointer-events: none;
  animation: unread-halo 2.4s ease-in-out infinite;
}
@keyframes unread-halo {
  0%,
  100% {
    opacity: 0.32;
    transform: scale(0.94);
  }
  50% {
    opacity: 0.92;
    transform: scale(1.08);
  }
}

.occupant > img {
  width: calc(var(--u) * 38);
  height: calc(var(--u) * 38);
  object-fit: contain;
  pointer-events: none;
}

/* 署名文字：极轻的深色半透明胶囊底（无 blur），在松针和彩灯上清晰不发虚 */
.occupant-name {
  position: absolute;
  top: calc(100% + var(--u) * 3);
  left: 50%;
  transform: translateX(-50%);
  max-width: calc(var(--u) * 116);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: calc(var(--u) * 1.5) calc(var(--u) * 9);
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.42);
  font-size: calc(var(--u) * 17);
  line-height: 1.35;
  color: #f6efe3;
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
  background: var(--text);
  border: 1px solid rgba(11, 18, 32, 0.35);
}
.occupant-replied img {
  width: 76%;
  height: 76%;
  object-fit: contain;
}
.occupant.is-mine {
  border-color: rgba(214, 180, 124, 0.85);
}
.occupant-mine {
  position: absolute;
  right: calc(var(--u) * -4);
  top: calc(var(--u) * -4);
  width: calc(var(--u) * 22);
  height: calc(var(--u) * 22);
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgba(18, 26, 43, 0.94);
  border: 1px solid var(--accent);
  color: var(--accent);
  font-size: calc(var(--u) * 13);
  font-weight: 600;
  line-height: 1;
}

/* ---------- 底部操作区 ---------- */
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
.main-btn {
  width: 100%;
  height: calc(var(--u) * 82);
  border-radius: calc(var(--u) * 22);
  background: var(--text);
  color: var(--on-paper);
  font-size: calc(var(--u) * 28);
  font-weight: 600;
  letter-spacing: 0.02em;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 calc(var(--u) * 10) calc(var(--u) * 28) rgba(0, 0, 0, 0.34);
  pointer-events: auto;
  transition: transform 0.15s ease, opacity 0.15s ease;
}
.main-btn:active {
  transform: scale(0.985);
  opacity: 0.9;
}

.sub-actions {
  display: flex;
  gap: calc(var(--u) * 12);
  justify-content: center;
  flex-wrap: wrap;
}
.sub-btn {
  height: calc(var(--u) * 54);
  padding: 0 calc(var(--u) * 22);
  border-radius: calc(var(--u) * 16);
  background: rgba(11, 18, 32, 0.8);
  border: 1px solid rgba(236, 228, 214, 0.18);
  color: var(--text);
  font-size: calc(var(--u) * 21);
  display: inline-flex;
  align-items: center;
  gap: calc(var(--u) * 8);
  text-decoration: none;
  pointer-events: auto;
  font-variant-numeric: tabular-nums;
}
.sub-btn:active {
  opacity: 0.82;
}
.sub-btn.accent {
  color: var(--accent);
  border-color: rgba(214, 180, 124, 0.5);
}
.sub-ico {
  width: 15px;
  height: 15px;
  object-fit: contain;
}
.sub-btn .dot {
  width: calc(var(--u) * 8);
  height: calc(var(--u) * 8);
  border-radius: 50%;
  background: var(--accent);
}

/* ---------- 遮罩 ---------- */
.stage-mask {
  position: absolute;
  inset: 0;
  z-index: 30;
  background: rgba(8, 13, 24, 0.84);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: calc(var(--u) * 14);
  text-align: center;
  padding: 0 calc(var(--u) * 60);
  font-size: calc(var(--u) * 24);
  color: var(--text-2);
}
.mask-spinner {
  width: calc(var(--u) * 42);
  height: calc(var(--u) * 42);
  border-radius: 50%;
  border: calc(var(--u) * 3) solid var(--line-strong);
  border-top-color: var(--accent);
  animation: spin 0.85s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.mask-emoji {
  margin: 0;
}
.mask-emoji img {
  width: calc(var(--u) * 88);
  height: calc(var(--u) * 88);
  object-fit: contain;
}
.mask-btn {
  margin-top: calc(var(--u) * 8);
  height: calc(var(--u) * 62);
  padding: 0 calc(var(--u) * 38);
  border-radius: calc(var(--u) * 18);
  background: var(--text);
  color: var(--on-paper);
  font-size: calc(var(--u) * 24);
  font-weight: 600;
}
</style>

<style>
/* teleport 到 body 的通用弹窗样式 */
.modal-mask {
  position: fixed;
  inset: 0;
  z-index: 140;
  background: rgba(6, 10, 18, 0.78);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.modal-card {
  width: min(100%, 340px);
  border-radius: var(--radius-lg);
  background: var(--surface);
  border: 1px solid var(--line-strong);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.55);
  padding: 24px 22px 20px;
  text-align: center;
}
.modal-eyebrow {
  margin: 0 0 6px;
  font-size: 12px;
  color: var(--text-3);
}
.modal-title {
  margin: 0 0 6px;
  font-family: var(--font-serif);
  font-size: 21px;
  font-weight: 600;
  color: var(--text);
}
.modal-desc {
  margin: 0 0 18px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-2);
}
.modal-input {
  width: 100%;
  height: 48px;
  border-radius: 12px;
  background: var(--surface-2);
  border: 1px solid var(--line-strong);
  padding: 0 14px;
  font-size: 17px;
  color: var(--text);
  margin-bottom: 14px;
}
.modal-input:focus {
  border-color: var(--accent);
}
.code-input {
  text-align: center;
  font-size: 24px;
  font-weight: 600;
  letter-spacing: 0.28em;
  text-indent: 0.28em;
  font-variant-numeric: tabular-nums;
}
.modal-primary {
  width: 100%;
  height: 46px;
  border-radius: 12px;
  background: var(--text);
  color: var(--on-paper);
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 8px;
}
.modal-primary:disabled {
  opacity: 0.45;
}
.modal-ghost {
  width: 100%;
  height: 40px;
  border-radius: 12px;
  background: transparent;
  border: 1px solid var(--line);
  color: var(--text-2);
  font-size: 14px;
}
.modal-error {
  margin: -6px 0 12px;
  font-size: 13px;
  color: #e59c94;
}
.passcode-card .pass-field-label {
  display: block;
  text-align: left;
  font-size: 12px;
  color: var(--text-2);
  margin: 0 0 6px 2px;
}

.welcome-code-box {
  margin: 10px 0 14px;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--surface-2);
  border: 1px solid var(--line-strong);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.welcome-code-label {
  font-size: 11px;
  color: var(--text-3);
}
.welcome-code-num {
  font-size: 28px;
  font-weight: 600;
  letter-spacing: 0.22em;
  text-indent: 0.22em;
  color: var(--accent);
  font-variant-numeric: tabular-nums;
}
.welcome-copy-btn {
  border-color: var(--line-strong);
  color: var(--text);
}
.welcome-later {
  margin-top: 6px;
  height: 34px;
  font-size: 13px;
}

/* 布置树弹窗 */
.modal-scroll {
  align-items: flex-start;
  padding: 4vh 20px;
  overflow-y: auto;
}
.decor-card {
  width: min(100%, 360px);
  text-align: left;
}
.decor-card .modal-eyebrow,
.decor-card .modal-title {
  text-align: center;
}
.decor-label {
  margin: 16px 0 8px;
  font-size: 12px;
  color: var(--text-2);
  display: flex;
  justify-content: space-between;
}
.decor-hint {
  font-size: 11px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.topper-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
  margin: 8px 0 14px;
}
.topper-opt {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 2px;
  min-width: 0;
  border-radius: 12px;
  border: 1.5px solid transparent;
  background: var(--surface-2);
}
.topper-opt img {
  width: 34px;
  height: 34px;
  object-fit: contain;
}
.topper-opt span {
  font-size: 10px;
  white-space: nowrap;
  color: var(--text-2);
}
.topper-opt.active {
  border-color: var(--accent);
  background: var(--accent-soft);
}
.topper-opt.active span {
  color: var(--accent);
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
  border-radius: 12px;
  border: 1.5px solid transparent;
  background: var(--surface-2);
  font-size: 11px;
  color: var(--text-2);
  min-width: 0;
}
.theme-thumb {
  width: 100%;
  aspect-ratio: 16 / 10;
  border-radius: 8px;
  background-size: cover;
  background-position: center 20%;
}
.theme-opt.active {
  border-color: var(--accent);
  background: var(--accent-soft);
}
.theme-opt.active span {
  color: var(--accent);
}
.decor-input {
  width: 100%;
  height: 44px;
  border-radius: 12px;
  background: var(--surface-2);
  border: 1px solid var(--line-strong);
  padding: 0 12px;
  font-size: 15px;
  color: var(--text);
}
.decor-input:focus {
  border-color: var(--accent);
}
.jump-group {
  margin: 4px 0 12px;
  text-align: left;
}
.jump-group-label {
  margin: 0 0 6px;
  font-size: 11px;
  color: var(--text-3);
}
.jump-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.jump-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 10px;
  border-radius: 9px;
  background: var(--surface-2);
  border: 1px solid var(--line);
  color: var(--text);
  font-size: 12px;
  max-width: 100%;
}
.jump-chip-code {
  color: var(--accent);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
}
.decor-textarea {
  width: 100%;
  resize: none;
  border-radius: 12px;
  background: var(--surface-2);
  border: 1px solid var(--line-strong);
  padding: 10px 12px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--text);
  min-height: 64px;
}
.decor-textarea:focus {
  border-color: var(--accent);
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
  border-radius: 10px;
  background: var(--surface-2);
  border: 1px solid var(--line);
  color: var(--text-2);
  font-size: 12px;
  white-space: nowrap;
}
.decor-card .modal-primary {
  margin-top: 4px;
}

/* 底部更多菜单 */
.menu-mask {
  align-items: flex-end;
  padding: 0;
}
.menu-sheet {
  width: 100%;
  max-width: 520px;
  border-radius: 22px 22px 0 0;
  background: var(--surface);
  border-top: 1px solid var(--line-strong);
  padding: 8px 18px calc(16px + env(safe-area-inset-bottom));
  animation: sheet-up 0.24s var(--ease);
}
.menu-handle {
  width: 38px;
  height: 4px;
  border-radius: 2px;
  background: var(--line-strong);
  margin: 2px auto 12px;
}
.menu-title {
  margin: 0 4px 10px;
  font-size: 12px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.menu-item {
  width: 100%;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 14px;
  border-radius: 12px;
  color: var(--text);
  font-size: 15px;
  background: var(--surface-2);
  margin-bottom: 7px;
}
.menu-item:active {
  opacity: 0.8;
}
.menu-hint {
  font-size: 12px;
  color: var(--text-3);
}
.menu-close {
  width: 100%;
  height: 44px;
  margin-top: 4px;
  border-radius: 12px;
  background: transparent;
  border: 1px solid var(--line);
  color: var(--text-2);
  font-size: 14px;
}
</style>
