<template>
  <view class="page" :style="pageStyle">
    <PageTopBar title="扫码核销" fallback-url="/pages/coach/workbench/index" />

    <scroll-view scroll-y class="page__scroll">
      <view class="page__inner">
        <!-- 扫码区 -->
        <view
          class="page__scan-hero"
          :style="{
            background: `linear-gradient(135deg, ${tc.primaryColor}1F, ${tc.secondaryColor}0A), ${tc.surfaceColor}`,
            borderColor: tc.outlineColor,
            boxShadow: tc.cardShadow,
          }"
        >
          <view class="page__scan-icon" :style="{ background: `${tc.primaryColor}1A` }">
            <AppIcon name="scan" :size="80" :color="tc.primaryColor" />
          </view>
          <text :style="{ color: tc.textSecondaryColor }">点击下方按钮开始扫码核销</text>
        </view>

        <!-- 扫码操作 -->
        <view class="page__actions">
          <ThemeButton type="primary" size="large" block :loading="scanning" @click="scanCode">
            开始扫码
          </ThemeButton>
          <ThemeButton type="default" size="large" block @click="showManualInput">
            手动输入核销码
          </ThemeButton>
        </view>

        <!-- 最近核销 -->
        <view
          class="page__section"
          :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
        >
          <view class="page__section-head">
            <text class="page__section-title" :style="{ color: tc.textColor }">最近核销</text>
            <text :style="{ color: tc.primaryColor, fontSize: '22rpx' }" @tap="goVerifyHistory">查看全部</text>
          </view>

          <view v-if="recentHistory.length > 0" class="page__history-list">
            <view
              v-for="item in recentHistory"
              :key="item.code"
              class="page__history-card"
              :style="{ background: tc.softFillColor }"
            >
              <view class="page__history-main">
                <text class="page__history-name" :style="{ color: tc.textColor }">{{ item.studentName }}</text>
                <text class="page__history-meta" :style="{ color: tc.textMutedColor }">{{ item.courseName }}</text>
                <text class="page__history-meta" :style="{ color: tc.textMutedColor }">{{ formatTime(item.verifiedAt) }}</text>
              </view>
              <text :style="{ color: tc.primaryColor, fontWeight: '700', fontSize: '24rpx', letterSpacing: '2rpx' }">{{ item.code }}</text>
            </view>
          </view>

          <EmptyState v-else icon="•" title="暂无核销记录" subtitle="开始扫码核销吧" />
        </view>
      </view>
    </scroll-view>

    <!-- 核销结果弹窗 -->
    <VerifyResult
      :visible="showResult"
      :success="verifySuccess"
      :message="verifyMessage"
      :bookingInfo="verifyBookingInfo"
      @confirm="handleResultConfirm"
    />

    <!-- 手动输入弹窗 -->
    <view v-if="showManual" class="page__modal" @click="closeManualInput">
      <view
        class="page__modal-content"
        :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor }"
        @click.stop
      >
        <view class="page__modal-header" :style="{ borderColor: tc.outlineColor }">
          <text :style="{ color: tc.textColor, fontSize: '30rpx', fontWeight: '800' }">手动输入核销码</text>
          <text :style="{ color: tc.textMutedColor, fontSize: '40rpx' }" @click="closeManualInput">×</text>
        </view>
        <view class="page__modal-body">
          <input
            v-model="manualCode"
            type="text"
            placeholder="请输入核销码（如：VF1A2B3C）"
            maxlength="8"
            class="page__modal-input"
            :style="{ color: tc.textColor, background: tc.softFillColor }"
          />
          <text :style="{ color: tc.textMutedColor, fontSize: '22rpx', marginTop: '14rpx', display: 'block', textAlign: 'center' }">
            核销码格式：VF + 6位大写字母数字
          </text>
        </view>
        <view class="page__modal-footer" :style="{ borderColor: tc.outlineColor }">
          <ThemeButton type="default" size="large" @click="closeManualInput">取消</ThemeButton>
          <ThemeButton type="primary" size="large" :loading="verifying" @click="submitManualCode">确定</ThemeButton>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { usePageTheme } from '@/utils/page-theme'
import AppIcon from '@/components/AppIcon.vue'
import EmptyState from '@/components/empty-state.vue'
import PageTopBar from '@/components/page-top-bar.vue'
import ThemeButton from '@/components/theme-button.vue'
import VerifyResult from '@/components/coach/VerifyResult.vue'
import { coachPageGuard } from '@/utils/coach-auth'
import { scanAndVerify, verifyByCode, getVerifyHistory } from '@/services/verification-service'
import { formatDateTime } from '@/utils/formatters'
import type { VerifyResult as VerifyResultType, VerifyHistory } from '@/types/coach'

const { tc, pageStyle } = usePageTheme()

const scanning = ref(false)
const verifying = ref(false)
const showResult = ref(false)
const verifySuccess = ref(false)
const verifyMessage = ref('')
const verifyBookingInfo = ref<VerifyResultType['bookingInfo']>()
const showManual = ref(false)
const manualCode = ref('')
const recentHistory = ref<VerifyHistory[]>([])

const formatTime = (time: string) => formatDateTime(time)

const loadRecentHistory = () => {
  const history = getVerifyHistory()
  recentHistory.value = history.slice(0, 5)
}

const scanCode = async () => {
  scanning.value = true
  try {
    const result = await scanAndVerify()
    verifySuccess.value = result.success
    verifyMessage.value = result.message || ''
    verifyBookingInfo.value = result.bookingInfo
    showResult.value = true
    if (result.success) loadRecentHistory()
  } catch (error: any) {
    if (!error.message?.includes('取消')) {
      verifySuccess.value = false
      verifyMessage.value = error.message || '核销失败'
      showResult.value = true
    }
  } finally {
    scanning.value = false
  }
}

const showManualInput = () => {
  showManual.value = true
  manualCode.value = ''
}

const closeManualInput = () => {
  showManual.value = false
  manualCode.value = ''
}

const submitManualCode = async () => {
  if (!manualCode.value?.trim()) {
    uni.showToast({ title: '请输入核销码', icon: 'none' })
    return
  }
  verifying.value = true
  try {
    const result = await verifyByCode(manualCode.value.trim().toUpperCase())
    closeManualInput()
    verifySuccess.value = result.success
    verifyMessage.value = result.message || ''
    verifyBookingInfo.value = result.bookingInfo
    showResult.value = true
    if (result.success) loadRecentHistory()
  } catch (error: any) {
    console.error('手动核销失败:', error)
  } finally {
    verifying.value = false
  }
}

const handleResultConfirm = () => { showResult.value = false }

const goVerifyHistory = () => {
  uni.navigateTo({ url: '/pages/coach/verify-history/index' })
}

onMounted(() => loadRecentHistory())

onShow(() => {
  if (!coachPageGuard()) return
  loadRecentHistory()
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;

  &__scroll { height: 100vh; }

  &__inner {
    padding: 132rpx 24rpx calc(120rpx + env(safe-area-inset-bottom));
  }

  &__scan-hero {
    padding: 80rpx 48rpx;
    border-radius: 28rpx;
    border: 1rpx solid;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 28rpx;
  }

  &__scan-icon {
    width: 140rpx;
    height: 140rpx;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__actions {
    margin-top: 22rpx;
    display: flex;
    flex-direction: column;
    gap: 16rpx;
  }

  &__section {
    margin-top: 28rpx;
    padding: 24rpx;
    border-radius: 28rpx;
    border: 1rpx solid;
  }

  &__section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 18rpx;
  }

  &__section-title {
    font-size: 28rpx;
    font-weight: 800;
  }

  &__history-list {
    display: flex;
    flex-direction: column;
    gap: 14rpx;
  }

  &__history-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16rpx;
    padding: 20rpx;
    border-radius: 20rpx;
  }

  &__history-main { flex: 1; }

  &__history-name {
    display: block;
    font-size: 28rpx;
    font-weight: 700;
  }

  &__history-meta {
    display: block;
    margin-top: 6rpx;
    font-size: 22rpx;
  }

  &__modal {
    position: fixed;
    inset: 0;
    z-index: 1000;
    background: rgba(0, 0, 0, 0.6);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 48rpx;
  }

  &__modal-content {
    width: 100%;
    max-width: 600rpx;
    border-radius: 28rpx;
    border: 1rpx solid;
  }

  &__modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 28rpx;
    border-bottom: 1rpx solid;
  }

  &__modal-body { padding: 28rpx; }

  &__modal-input {
    width: 100%;
    padding: 24rpx;
    font-size: 32rpx;
    text-align: center;
    letter-spacing: 4rpx;
    border-radius: 20rpx;
    text-transform: uppercase;
  }

  &__modal-footer {
    display: flex;
    gap: 16rpx;
    padding: 28rpx;
    border-top: 1rpx solid;
  }
}
</style>
