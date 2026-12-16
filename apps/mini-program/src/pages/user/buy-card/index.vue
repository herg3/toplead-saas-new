<template>
  <view class="buy-card-page" :style="pageStyle">
    <PageTopBar title="购买会员卡" fallback-url="/pages/user/my-cards/index" />

    <scroll-view scroll-y class="buy-card-page__scroll">
      <view class="buy-card-page__inner">
        <view class="buy-card-page__hero">
          <text class="buy-card-page__eyebrow">MEMBERSHIP PLAN</text>
          <text class="buy-card-page__title">选择适合你的训练权益</text>
          <text class="buy-card-page__subtitle">
            支持次卡与期限卡，购买后自动同步到会员中心与预约权益。
          </text>
        </view>

        <view v-if="saleCoach.name" class="buy-card-page__coach">
          <text class="buy-card-page__coach-label">推荐教练</text>
          <text class="buy-card-page__coach-name">{{ saleCoach.name }}</text>
          <text class="buy-card-page__coach-note">该订单将自动归属到推荐教练，购买页不可手动修改。</text>
        </view>

        <LoadingSpinner v-if="loading" text="正在加载会员卡方案..." />

        <EmptyState
          v-else-if="templates.length === 0"
          icon="□"
          title="暂无可购买会员卡"
          subtitle="商家后台暂未上架会员卡模板，可稍后再试。"
        />

        <view v-else class="buy-card-page__list">
          <view
            v-for="item in templates"
            :key="item.id"
            class="buy-card-page__card"
            :class="{ 'buy-card-page__card--active': selectedId === item.id }"
            @tap="selectedId = item.id"
          >
            <view class="buy-card-page__card-top">
              <view>
                <text class="buy-card-page__card-kicker">{{ item.typeLabel }}</text>
                <text class="buy-card-page__card-name">{{ item.name }}</text>
              </view>
              <view class="buy-card-page__card-check">
                <text>{{ selectedId === item.id ? '已选中' : '点击选择' }}</text>
              </view>
            </view>

            <view class="buy-card-page__card-main">
              <text class="buy-card-page__price">¥{{ item.price }}</text>
              <view class="buy-card-page__benefit-list">
                <text v-if="item.times" class="buy-card-page__benefit">可用 {{ item.times }} 次</text>
                <text v-if="item.days" class="buy-card-page__benefit">有效期 {{ item.days }} 天</text>
                <text class="buy-card-page__benefit">{{ item.description }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>
    </scroll-view>

    <view class="buy-card-page__footer">
      <view class="buy-card-page__footer-info">
        <text class="buy-card-page__footer-label">当前方案</text>
        <text class="buy-card-page__footer-value">
          {{ selectedTemplate?.name || '请选择会员卡' }}
        </text>
      </view>
      <ThemeButton
        type="primary"
        size="large"
        :disabled="!selectedId"
        :loading="submitting"
        @click="submitPurchase"
      >
        立即购买
      </ThemeButton>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import EmptyState from '@/components/empty-state.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import PageTopBar from '@/components/page-top-bar.vue'
import ThemeButton from '@/components/theme-button.vue'
import { get, post } from '@/utils/request'
import { usePageTheme } from '@/utils/page-theme'

interface CardTemplateItem {
  id: number
  name: string
  price: number
  description: string
  times?: number
  days?: number
  type?: string
  typeLabel: string
}

const templates = ref<CardTemplateItem[]>([])
const selectedId = ref(0)
const loading = ref(false)
const submitting = ref(false)
const saleCode = ref('')
const saleCoach = ref({ id: 0, name: '' })
const shareOpenRecorded = ref(false)
const { pageStyle } = usePageTheme()

const selectedTemplate = computed(() => templates.value.find((item) => item.id === selectedId.value))

const getTypeLabel = (type?: string) => {
  if (type === 'TIMES') return '次卡'
  if (type === 'PERIOD' || type === 'DURATION') return '期限卡'
  if (type === 'UNLIMITED') return '无限卡'
  return '会员卡'
}

const loadTemplates = async () => {
  loading.value = true
  try {
    const tenantId = Number(uni.getStorageSync('tenantId') || 1)
    const data = saleCode.value
      ? await loadTemplatesFromSaleCode()
      : await get<any[]>('/member/template/public', { tenantId }, { showLoading: false, showError: false })

    templates.value = Array.isArray(data)
      ? data.map((item: any) => ({
          id: Number(item.id),
          name: String(item.name || '会员卡'),
          price: Number(item.price || 0),
          description: String(item.description || '支持课程预约与到店训练'),
          times: item.times ? Number(item.times) : undefined,
          days: item.days ? Number(item.days) : undefined,
          type: item.type ? String(item.type) : undefined,
          typeLabel: getTypeLabel(item.type),
        }))
      : []

    if (templates.value.length > 0 && !templates.value.some((item) => item.id === selectedId.value)) {
      selectedId.value = templates.value[0].id
    }
  } catch (error) {
    console.error('loadTemplates failed', error)
    templates.value = []
  } finally {
    loading.value = false
  }
}

const loadTemplatesFromSaleCode = async () => {
  const data = await get<any>(`/member/card-sale-link/${encodeURIComponent(saleCode.value)}`, undefined, {
    showLoading: false,
    showError: true,
  })
  recordSaleLinkOpen()
  const tenantId = Number(data?.tenant?.id || 0)
  if (tenantId) {
    uni.setStorageSync('tenantId', String(tenantId))
  }
  saleCoach.value = {
    id: Number(data?.coach?.id || 0),
    name: String(data?.coach?.name || ''),
  }
  return Array.isArray(data?.templates) ? data.templates : []
}

const recordSaleLinkOpen = async () => {
  if (!saleCode.value || shareOpenRecorded.value) return
  shareOpenRecorded.value = true
  try {
    await post(
      `/member/card-sale-link/${encodeURIComponent(saleCode.value)}/share-open`,
      { channel: 'WECHAT' },
      { showLoading: false, showError: false },
    )
  } catch (error) {
    console.error('record sale link open failed', error)
  }
}

const buildLoginReturnUrl = () => {
  const tenantId = uni.getStorageSync('tenantId') || ''
  const params: string[] = []
  if (tenantId) params.push(`tenantId=${encodeURIComponent(String(tenantId))}`)
  if (saleCode.value) params.push(`saleCode=${encodeURIComponent(saleCode.value)}`)
  if (selectedId.value) params.push(`templateId=${encodeURIComponent(String(selectedId.value))}`)
  return `/pages/user/buy-card/index${params.length ? `?${params.join('&')}` : ''}`
}

const submitPurchase = async () => {
  if (!selectedId.value) return

  if (!uni.getStorageSync('token')) {
    uni.setStorageSync('loginRedirectUrl', buildLoginReturnUrl())
    uni.navigateTo({ url: '/pages/common/login/login' })
    return
  }

  submitting.value = true
  try {
    await post(
      '/member/purchase',
      { templateId: selectedId.value, saleCode: saleCode.value || undefined },
      {
        showLoading: true,
        loadingText: '正在创建会员卡...',
      },
    )

    uni.showToast({
      title: '购买成功',
      icon: 'success',
    })

    setTimeout(() => {
      uni.redirectTo({ url: '/pages/user/my-cards/index' })
    }, 300)
  } catch (error) {
    console.error('submitPurchase failed', error)
  } finally {
    submitting.value = false
  }
}

onLoad((options) => {
  const tenantId = Number(options?.tenantId || options?.tenant_id || 0)
  if (tenantId) {
    uni.setStorageSync('tenantId', String(tenantId))
  }
  saleCode.value = String(options?.saleCode || '').trim()
  const templateId = Number(options?.templateId || 0)
  if (templateId) {
    selectedId.value = templateId
  }
  loadTemplates()
})
</script>

<style lang="scss" scoped>
.buy-card-page {
  height: 100vh;
  display: flex;
  flex-direction: column;

  &__scroll {
    flex: 1;
    min-height: 0;
    height: auto;
  }

  &__inner {
    padding: 24rpx 24rpx calc(240rpx + env(safe-area-inset-bottom));
  }

  &__hero {
    padding: 32rpx 28rpx;
    border-radius: 32rpx;
    border: 1rpx solid var(--border-color);
    background:
      linear-gradient(135deg, var(--primary-soft-color), var(--secondary-soft-color)),
      var(--surface-color);
    box-shadow: var(--card-shadow);
  }

  &__eyebrow {
    display: block;
    font-size: 18rpx;
    letter-spacing: 3rpx;
    color: var(--primary-color);
  }

  &__title {
    display: block;
    margin-top: 14rpx;
    font-size: 40rpx;
    line-height: 1.24;
    font-weight: 900;
    color: var(--text-color);
  }

  &__subtitle {
    display: block;
    margin-top: 14rpx;
    font-size: 24rpx;
    line-height: 1.7;
    color: var(--text-secondary);
  }

  &__list {
    margin-top: 22rpx;
    display: flex;
    flex-direction: column;
    gap: 18rpx;
  }

  &__coach {
    margin-top: 18rpx;
    padding: 24rpx;
    border-radius: 18rpx;
    border: 1rpx solid var(--border-color);
    background: var(--surface-color);
    box-shadow: var(--card-shadow);
  }

  &__coach-label {
    display: block;
    font-size: 22rpx;
    color: var(--text-muted);
  }

  &__coach-name {
    display: block;
    margin-top: 8rpx;
    font-size: 32rpx;
    font-weight: 800;
    color: var(--primary-color);
  }

  &__coach-note {
    display: block;
    margin-top: 8rpx;
    font-size: 22rpx;
    line-height: 1.5;
    color: var(--text-secondary);
  }

  &__card {
    padding: 28rpx;
    border-radius: 28rpx;
    border: 1rpx solid var(--border-color);
    background: var(--surface-color);
    box-shadow: var(--card-shadow);
  }

  &__card--active {
    border-color: var(--primary-color);
    background:
      linear-gradient(135deg, var(--primary-soft-color), var(--secondary-soft-color)),
      var(--surface-high-color);
  }

  &__card-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16rpx;
  }

  &__card-kicker {
    display: block;
    font-size: 18rpx;
    letter-spacing: 2rpx;
    color: var(--text-muted);
  }

  &__card-name {
    display: block;
    margin-top: 10rpx;
    font-size: 34rpx;
    font-weight: 800;
    color: var(--text-color);
  }

  &__card-check {
    padding: 10rpx 18rpx;
    border-radius: 999rpx;
    background: rgba(255, 255, 255, 0.04);
    color: var(--text-secondary);
    font-size: 20rpx;
    white-space: nowrap;
  }

  &__card-main {
    margin-top: 24rpx;
  }

  &__price {
    display: block;
    font-size: 58rpx;
    line-height: 1;
    font-weight: 900;
    color: var(--primary-color);
  }

  &__benefit-list {
    margin-top: 18rpx;
    display: flex;
    flex-direction: column;
    gap: 10rpx;
  }

  &__benefit {
    font-size: 24rpx;
    line-height: 1.65;
    color: var(--text-secondary);
  }

  &__footer {
    position: fixed;
    left: 24rpx;
    right: 24rpx;
    bottom: calc(24rpx + env(safe-area-inset-bottom));
    display: flex;
    align-items: center;
    gap: 18rpx;
    padding: 18rpx 18rpx 18rpx 22rpx;
    border-radius: 28rpx;
    border: 1rpx solid var(--border-color);
    background: var(--surface-color);
    box-shadow: var(--card-shadow);
    backdrop-filter: blur(20rpx);
    -webkit-backdrop-filter: blur(20rpx);
    z-index: 90;
  }

  &__footer-info {
    flex: 1;
    min-width: 0;
  }

  &__footer-label {
    display: block;
    font-size: 20rpx;
    color: var(--text-muted);
  }

  &__footer-value {
    display: block;
    margin-top: 6rpx;
    font-size: 28rpx;
    font-weight: 700;
    color: var(--text-color);
  }
}
</style>
