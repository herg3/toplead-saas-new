<template>
  <view class="agreement-page">
    <view class="topbar">
      <view class="topbar__inner">
        <view class="topbar__back" @tap="goBack">
          <text class="topbar__icon">‹</text>
        </view>
        <text class="topbar__title">{{ title }}</text>
        <view class="topbar__spacer"></view>
      </view>
    </view>

    <scroll-view scroll-y class="agreement-page__scroll">
      <view class="agreement-page__inner">
        <view v-if="loading" class="state">
          <text class="state__text">加载中...</text>
        </view>

        <view v-else>
          <view class="agreement-page__head">
            <text class="agreement-page__title">{{ title }}</text>
            <text v-if="version" class="agreement-page__version">版本 {{ version }}</text>
          </view>

          <view class="agreement-page__content">
            <text
              v-for="(line, index) in contentLines"
              :key="index"
              class="agreement-page__paragraph"
              :class="{ 'agreement-page__paragraph--blank': !line }"
            >{{ line || ' ' }}</text>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { getAgreementDetail, type AgreementType } from '@/services/agreement-service'

const validTypes: AgreementType[] = ['USER', 'PRIVACY', 'MERCHANT']

const type = ref<AgreementType>('USER')
const title = ref('用户协议')
const version = ref('')
const content = ref('')
const loading = ref(false)

const contentLines = computed(() => {
  return content.value ? content.value.replace(/\r\n/g, '\n').split('\n') : ['协议内容暂未配置。']
})

const normalizeType = (value?: string): AgreementType => {
  const normalized = String(value || '').toUpperCase()
  return validTypes.includes(normalized as AgreementType) ? normalized as AgreementType : 'USER'
}

const loadAgreement = async () => {
  loading.value = true
  try {
    const detail = await getAgreementDetail(type.value)
    title.value = detail.title
    version.value = detail.version || ''
    content.value = detail.content || '协议内容暂未配置。'
  } catch (error) {
    content.value = '协议内容加载失败，请稍后重试。'
  } finally {
    loading.value = false
  }
}

const goBack = () => {
  uni.navigateBack({
    fail: () => {
      uni.reLaunch({ url: '/pages/tenant-select/index' })
    },
  })
}

onLoad((options) => {
  type.value = normalizeType(options?.type)
  if (type.value === 'PRIVACY') title.value = '隐私政策'
  if (type.value === 'MERCHANT') title.value = '商家协议'
  loadAgreement()
})
</script>

<style lang="scss" scoped>
.agreement-page {
  min-height: 100vh;
  background: #f7f7f7;
}

.topbar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 20;
  background: rgba(247, 247, 247, 0.94);
}

.topbar__inner {
  height: calc(88rpx + env(safe-area-inset-top, 0px));
  padding: env(safe-area-inset-top, 0px) 28rpx 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.topbar__back,
.topbar__spacer {
  width: 72rpx;
  height: 72rpx;
  display: flex;
  align-items: center;
}

.topbar__icon {
  font-size: 56rpx;
  line-height: 1;
  color: #111;
}

.topbar__title {
  flex: 1;
  text-align: center;
  font-size: 30rpx;
  font-weight: 800;
  color: #111;
}

.agreement-page__scroll {
  height: 100vh;
}

.agreement-page__inner {
  padding: calc(88rpx + env(safe-area-inset-top, 0px) + 24rpx) 28rpx 64rpx;
}

.agreement-page__head,
.agreement-page__content {
  background: #fff;
  border-radius: 16rpx;
  border: 1rpx solid #ececec;
}

.agreement-page__head {
  padding: 32rpx 28rpx;
  margin-bottom: 20rpx;
}

.agreement-page__title {
  display: block;
  font-size: 40rpx;
  font-weight: 900;
  color: #111;
}

.agreement-page__version {
  display: block;
  margin-top: 10rpx;
  font-size: 22rpx;
  color: #777;
}

.agreement-page__content {
  padding: 28rpx;
}

.agreement-page__paragraph {
  display: block;
  font-size: 26rpx;
  line-height: 1.8;
  color: #333;
  word-break: break-word;
  white-space: pre-wrap;
}

.agreement-page__paragraph + .agreement-page__paragraph {
  margin-top: 8rpx;
}

.agreement-page__paragraph--blank {
  min-height: 18rpx;
}

.state {
  height: 320rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.state__text {
  font-size: 26rpx;
  color: #777;
}
</style>
