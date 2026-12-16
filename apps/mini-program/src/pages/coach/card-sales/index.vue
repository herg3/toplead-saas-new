<template>
  <view class="card-sales-page" :style="pageStyle">
    <PageTopBar title="教练售卡" fallback-url="/pages/coach/workbench/index" />

    <scroll-view scroll-y class="card-sales-page__scroll">
      <view class="card-sales-page__inner">
        <view class="card-sales-page__summary">
          <text class="card-sales-page__summary-title">售卡链接</text>
          <text class="card-sales-page__summary-text">选择会员卡生成专属路径，顾客从路径购卡后自动计入你的开卡业绩。</text>
        </view>

        <view v-if="growthSummary" class="card-sales-page__growth">
          <view class="card-sales-page__growth-item">
            <text class="card-sales-page__growth-value">¥{{ formatMoney(growthSummary.saleAmount) }}</text>
            <text class="card-sales-page__growth-label">本月业绩</text>
          </view>
          <view class="card-sales-page__growth-item">
            <text class="card-sales-page__growth-value">{{ growthSummary.cardCount || 0 }}</text>
            <text class="card-sales-page__growth-label">开卡单数</text>
          </view>
          <view class="card-sales-page__growth-item">
            <text class="card-sales-page__growth-value">{{ growthSummary.rank || '-' }}</text>
            <text class="card-sales-page__growth-label">当前排名</text>
          </view>
        </view>

        <view v-if="growthSummary?.target" class="card-sales-page__target">
          <view class="card-sales-page__section-head">
            <text class="card-sales-page__section-title">本月目标</text>
            <text class="card-sales-page__section-meta">{{ formatPercent(growthSummary.completionRate) }}</text>
          </view>
          <view class="card-sales-page__target-bar">
            <view class="card-sales-page__target-fill" :style="{ width: `${targetProgress}%` }" />
          </view>
          <text class="card-sales-page__target-text">
            目标 ¥{{ formatMoney(growthSummary.target.targetAmount) }} · {{ growthSummary.target.targetCardCount || 0 }} 单
          </text>
        </view>

        <LoadingSpinner v-if="loading" text="正在加载售卡方案..." />

        <EmptyState
          v-else-if="templates.length === 0"
          icon="□"
          title="暂无可售会员卡"
          subtitle="商家后台上架会员卡模板后可生成售卡链接。"
        />

        <view v-else class="card-sales-page__list">
          <view v-for="item in templates" :key="item.id" class="card-sales-page__template">
            <view class="card-sales-page__template-main">
              <view>
                <text class="card-sales-page__type">{{ getTypeLabel(item.type) }}</text>
                <text class="card-sales-page__name">{{ item.name }}</text>
              </view>
              <view class="card-sales-page__price-box">
                <text class="card-sales-page__price">¥{{ formatMoney(item.price) }}</text>
                <text class="card-sales-page__commission">预计佣金 ¥{{ formatMoney(item.estimatedCommission) }}</text>
              </view>
            </view>

            <view class="card-sales-page__benefits">
              <text v-if="item.times" class="card-sales-page__benefit">可用 {{ item.times }} 次</text>
              <text v-if="item.days" class="card-sales-page__benefit">有效期 {{ item.days }} 天</text>
              <text v-if="item.description" class="card-sales-page__benefit">{{ item.description }}</text>
            </view>

            <view class="card-sales-page__actions">
              <button class="card-sales-page__button" @tap="copyTemplatePath(item.id)">复制路径</button>
              <button class="card-sales-page__button card-sales-page__button--primary" open-type="share" @tap="prepareShare(item.id)">
                分享给顾客
              </button>
            </view>
          </view>
        </view>

        <view v-if="links.length > 0" class="card-sales-page__recent">
          <view class="card-sales-page__section-head">
            <text class="card-sales-page__section-title">最近链接</text>
            <text class="card-sales-page__section-meta">{{ links.length }} 条</text>
          </view>
          <view v-for="link in links" :key="link.id" class="card-sales-page__link">
            <view>
              <text class="card-sales-page__link-name">{{ link.templateName || '通用售卡链接' }}</text>
              <text class="card-sales-page__link-meta">成交 {{ link.orderCount }} 单 · ¥{{ formatMoney(link.dealAmount) }}</text>
              <text class="card-sales-page__link-meta">
                打开 {{ link.clickCount }} 次 · {{ link.saleCode }}
              </text>
            </view>
            <view class="card-sales-page__link-actions">
              <text class="card-sales-page__link-status" :class="{ 'card-sales-page__link-status--off': link.status !== 1 }">
                {{ link.status === 1 ? '启用' : '停用' }}
              </text>
              <text v-if="link.status === 1" class="card-sales-page__link-op" @tap="copyLink(link)">复制</text>
              <text v-if="link.status === 1" class="card-sales-page__link-op" @tap="showAssets(link.id)">素材</text>
              <text v-if="link.status === 1" class="card-sales-page__link-op" @tap="disableLink(link.id)">停用</text>
            </view>
          </view>
        </view>

        <view v-if="assetInfo" class="card-sales-page__assets">
          <view class="card-sales-page__section-head">
            <text class="card-sales-page__section-title">售卡素材</text>
            <text class="card-sales-page__section-meta">{{ assetInfo.link?.saleCode || '' }}</text>
          </view>
          <view class="card-sales-page__asset-row">
            <text class="card-sales-page__asset-label">小程序码</text>
            <text class="card-sales-page__asset-status">{{ assetInfo.miniCode?.status || '-' }}</text>
          </view>
          <text class="card-sales-page__asset-message">{{ assetInfo.miniCode?.message || '' }}</text>
          <view class="card-sales-page__asset-row">
            <text class="card-sales-page__asset-label">售卡海报</text>
            <text class="card-sales-page__asset-status">{{ assetInfo.poster?.status || '-' }}</text>
          </view>
          <text class="card-sales-page__asset-message">{{ assetInfo.poster?.message || '' }}</text>
        </view>

        <view v-if="referralRewards.length > 0" class="card-sales-page__recent">
          <view class="card-sales-page__section-head">
            <text class="card-sales-page__section-title">裂变奖励</text>
            <text class="card-sales-page__section-meta">{{ referralRewards.length }} 条</text>
          </view>
          <view v-for="reward in referralRewards" :key="reward.id" class="card-sales-page__reward">
            <text class="card-sales-page__reward-main">¥{{ formatMoney(reward.rewardAmount) }} · {{ reward.status }}</text>
            <text class="card-sales-page__reward-meta">{{ reward.customerName || reward.customerPhone || '顾客' }}</text>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onShow, onShareAppMessage } from '@dcloudio/uni-app'
import EmptyState from '@/components/empty-state.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import PageTopBar from '@/components/page-top-bar.vue'
import {
  createCoachCardSaleLink,
  disableCoachCardSaleLink,
  getCoachCardSaleAssets,
  getCoachCardSaleLinks,
  getCoachCardTemplates,
  getCoachReferralRewards,
  getCoachSalesGrowth,
  recordCoachCardSaleShare,
} from '@/services/coach-service'
import type { CoachCardSaleLink, CoachCardTemplate } from '@/types/coach'
import { coachPageGuard } from '@/utils/coach-auth'
import { usePageTheme } from '@/utils/page-theme'

const templates = ref<CoachCardTemplate[]>([])
const links = ref<CoachCardSaleLink[]>([])
const loading = ref(false)
const shareLink = ref<CoachCardSaleLink | null>(null)
const growthSummary = ref<any>(null)
const assetInfo = ref<any>(null)
const referralRewards = ref<any[]>([])
const disablingLinkId = ref<number | null>(null)
const { pageStyle } = usePageTheme()

const targetProgress = computed(() => {
  const rate = Number(growthSummary.value?.completionRate || 0)
  return Math.max(0, Math.min(100, Math.round(rate * 100)))
})

const getTypeLabel = (type?: string) => {
  if (type === 'TIMES') return '次卡'
  if (type === 'DURATION' || type === 'PERIOD') return '期限卡'
  if (type === 'UNLIMITED') return '无限卡'
  return '会员卡'
}

const formatMoney = (value: unknown) => {
  const amount = Number(value)
  return Number.isFinite(amount) ? amount.toFixed(2) : '0.00'
}

const formatPercent = (value: unknown) => {
  const amount = Number(value)
  return Number.isFinite(amount) ? `${(amount * 100).toFixed(1)}%` : '0.0%'
}

const loadData = async () => {
  loading.value = true
  try {
    const [templateList, linkList, growth, rewards] = await Promise.all([
      getCoachCardTemplates(),
      getCoachCardSaleLinks(),
      getCoachSalesGrowth().catch(() => null),
      getCoachReferralRewards({ page: 1, pageSize: 3 }).catch(() => null),
    ])
    templates.value = templateList
    links.value = linkList
    growthSummary.value = growth?.summary || null
    referralRewards.value = Array.isArray(rewards?.list) ? rewards.list : []
  } catch (error) {
    console.error('加载教练售卡数据失败:', error)
    templates.value = []
    links.value = []
  } finally {
    loading.value = false
  }
}

const findActiveLink = (templateId: number) =>
  links.value.find((item) => item.templateId === templateId && item.status === 1)

const ensureTemplateLink = async (templateId: number) => {
  const existing = findActiveLink(templateId)
  if (existing) return existing
  const created = await createCoachCardSaleLink(templateId)
  links.value = [created, ...links.value]
  return created
}

const copyTemplatePath = async (templateId: number) => {
  try {
    const link = await ensureTemplateLink(templateId)
    await recordShare(link.id, 'COPY')
    uni.setClipboardData({
      data: link.path,
      success: () => {
        uni.showToast({ title: '售卡路径已复制', icon: 'success' })
      },
    })
  } catch (error) {
    console.error('copy card sale path failed', error)
  }
}

const prepareShare = async (templateId: number) => {
  try {
    shareLink.value = await ensureTemplateLink(templateId)
    await recordShare(shareLink.value.id, 'WECHAT')
  } catch (error) {
    console.error('prepare card sale share failed', error)
  }
}

const recordShare = async (id: number, channel: string) => {
  try {
    const updated = await recordCoachCardSaleShare(id, channel)
    links.value = links.value.map((item) => (item.id === updated.id ? { ...item, ...updated } : item))
  } catch (error) {
    console.error('record card sale share failed', error)
  }
}

const copyLink = async (link: CoachCardSaleLink) => {
  try {
    await recordShare(link.id, 'COPY')
    uni.setClipboardData({
      data: link.path,
      success: () => {
        uni.showToast({ title: '售卡路径已复制', icon: 'success' })
      },
    })
  } catch (error) {
    console.error('copy card sale link failed', error)
  }
}

const showAssets = async (id: number) => {
  try {
    assetInfo.value = await getCoachCardSaleAssets(id)
  } catch (error) {
    console.error('load card sale assets failed', error)
    uni.showToast({ title: '售卡素材读取失败', icon: 'none' })
  }
}

const disableLink = async (id: number) => {
  if (disablingLinkId.value) return
  disablingLinkId.value = id
  try {
    const updated = await disableCoachCardSaleLink(id)
    links.value = links.value.map((item) => (item.id === updated.id ? updated : item))
    uni.showToast({ title: '售卡链接已停用', icon: 'success' })
  } catch (error) {
    console.error('disable card sale link failed', error)
  } finally {
    disablingLinkId.value = null
  }
}

onShareAppMessage(() => {
  const link = shareLink.value || links.value.find((item) => item.status === 1) || null
  return {
    title: '推荐你购买会员卡',
    path: link?.path || '/pages/user/buy-card/index',
  }
})

onShow(() => {
  if (!coachPageGuard()) return
  loadData()
})
</script>

<style lang="scss" scoped>
.card-sales-page {
  min-height: 100vh;
  background: var(--background-color);

  &__scroll {
    height: 100vh;
  }

  &__inner {
    padding: 24rpx 24rpx calc(140rpx + env(safe-area-inset-bottom));
  }

  &__summary,
  &__growth,
  &__target,
  &__template,
  &__recent,
  &__link,
  &__assets {
    border: 1rpx solid var(--border-color);
    background: var(--surface-color);
    box-shadow: var(--card-shadow);
  }

  &__summary {
    padding: 28rpx;
    border-radius: 18rpx;
  }

  &__growth {
    margin-top: 18rpx;
    padding: 22rpx;
    border-radius: 18rpx;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 14rpx;
  }

  &__growth-item {
    min-width: 0;
  }

  &__growth-value {
    display: block;
    font-size: 30rpx;
    font-weight: 900;
    color: var(--primary-color);
  }

  &__growth-label {
    display: block;
    margin-top: 6rpx;
    font-size: 20rpx;
    color: var(--text-muted);
  }

  &__target,
  &__assets {
    margin-top: 18rpx;
    padding: 24rpx;
    border-radius: 18rpx;
  }

  &__target-bar {
    margin-top: 18rpx;
    height: 12rpx;
    border-radius: 999rpx;
    overflow: hidden;
    background: var(--border-color);
  }

  &__target-fill {
    height: 100%;
    border-radius: inherit;
    background: var(--primary-color);
  }

  &__target-text {
    display: block;
    margin-top: 12rpx;
    font-size: 22rpx;
    color: var(--text-secondary);
  }

  &__summary-title,
  &__name,
  &__section-title,
  &__link-name {
    display: block;
    font-weight: 800;
    color: var(--text-color);
  }

  &__summary-title {
    font-size: 34rpx;
  }

  &__summary-text {
    display: block;
    margin-top: 12rpx;
    font-size: 24rpx;
    line-height: 1.6;
    color: var(--text-secondary);
  }

  &__list {
    margin-top: 22rpx;
    display: flex;
    flex-direction: column;
    gap: 18rpx;
  }

  &__template {
    padding: 26rpx;
    border-radius: 18rpx;
  }

  &__template-main,
  &__section-head,
  &__link {
    display: flex;
    justify-content: space-between;
    gap: 18rpx;
  }

  &__type {
    display: block;
    font-size: 22rpx;
    color: var(--primary-color);
  }

  &__name {
    margin-top: 8rpx;
    font-size: 32rpx;
  }

  &__price-box {
    text-align: right;
    flex-shrink: 0;
  }

  &__price {
    display: block;
    font-size: 34rpx;
    font-weight: 900;
    color: var(--primary-color);
  }

  &__commission,
  &__benefit,
  &__section-meta,
  &__link-meta {
    display: block;
    font-size: 22rpx;
    color: var(--text-muted);
  }

  &__benefits {
    margin-top: 20rpx;
    display: flex;
    flex-direction: column;
    gap: 8rpx;
  }

  &__actions {
    margin-top: 24rpx;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16rpx;
  }

  &__button {
    height: 72rpx;
    line-height: 72rpx;
    border-radius: 10rpx;
    border: 1rpx solid var(--border-color);
    background: var(--surface-color);
    color: var(--text-color);
    font-size: 26rpx;
  }

  &__button--primary {
    border-color: var(--primary-color);
    background: var(--primary-color);
    color: #fff;
  }

  &__recent {
    margin-top: 28rpx;
    padding: 24rpx;
    border-radius: 18rpx;
  }

  &__section-title {
    font-size: 30rpx;
  }

  &__link {
    margin-top: 16rpx;
    align-items: center;
    padding: 20rpx;
    border-radius: 14rpx;
    box-shadow: none;
  }

  &__link-name {
    font-size: 26rpx;
  }

  &__link-meta {
    margin-top: 8rpx;
  }

  &__link-actions {
    text-align: right;
    flex-shrink: 0;
  }

  &__link-status,
  &__link-op {
    display: block;
    font-size: 22rpx;
  }

  &__link-status {
    color: var(--primary-color);
  }

  &__link-status--off {
    color: var(--text-muted);
  }

  &__link-op {
    margin-top: 8rpx;
    color: var(--danger-color, #d93026);
  }

  &__asset-row {
    margin-top: 16rpx;
    display: flex;
    justify-content: space-between;
    gap: 18rpx;
  }

  &__asset-label,
  &__asset-status,
  &__asset-message,
  &__reward-main,
  &__reward-meta {
    display: block;
    font-size: 22rpx;
  }

  &__asset-label,
  &__reward-main {
    color: var(--text-color);
    font-weight: 700;
  }

  &__asset-status {
    color: var(--primary-color);
  }

  &__asset-message,
  &__reward-meta {
    margin-top: 8rpx;
    line-height: 1.5;
    color: var(--text-muted);
  }

  &__reward {
    margin-top: 14rpx;
    padding-top: 14rpx;
    border-top: 1rpx solid var(--border-color);
  }
}
</style>
