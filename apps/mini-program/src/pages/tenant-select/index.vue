<template>
  <view class="page">
    <!-- Glass Navigation Bar -->
    <view class="nav">
      <view class="nav__inner">
        <view class="nav__left">
          <text class="nav__icon" @tap="handleScan">&#xe5d2;</text>
          <text class="nav__brand">TOPLEAD</text>
        </view>
      </view>
    </view>

    <scroll-view
      scroll-y
      class="page__scroll"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <view class="page__body">
        <!-- Search & Scan -->
        <view class="search">
          <view class="search__bar">
            <text class="search__icon">&#xe8b6;</text>
            <input
              v-model="searchKeyword"
              class="search__input"
              placeholder="搜索健身房或工作室..."
              placeholder-class="search__placeholder"
            />
          </view>
          <view class="search__scan" @tap="handleScan">
            <text class="search__scan-icon">&#xef6b;</text>
          </view>
        </view>

        <!-- Loading State -->
        <view v-if="loading" class="state">
          <text class="state__title">正在加载场馆...</text>
        </view>

        <!-- Error State -->
        <view v-else-if="loadError" class="state">
          <text class="state__title">场馆加载失败</text>
          <text class="state__desc">{{ loadErrorMessage }}</text>
          <view class="state__btn" @tap="loadTenantList">
            <text class="state__btn-text">重新加载</text>
          </view>
        </view>

        <template v-else>
          <!-- Recommended Section -->
          <view class="section" v-if="filteredList.length">
            <view class="section__head">
              <view class="section__head-left">
                <text class="section__label">精选推荐</text>
                <text class="section__title">推荐场馆</text>
              </view>
              <text class="section__more">查看全部</text>
            </view>

            <scroll-view scroll-x class="featured" show-scrollbar="false">
              <view class="featured__row">
                <view
                  v-for="(tenant, idx) in filteredList"
                  :key="'f-' + tenant.id"
                  class="featured__card"
                  :class="{ 'featured__card--offset': idx % 2 === 1 }"
                  @tap="selectTenant(tenant)"
                >
                  <view class="featured__img-wrap">
                    <RemoteImage
                      v-if="getTenantCover(tenant)"
                      :src="getTenantCover(tenant)"
                      class="featured__img"
                      mode="aspectFill"
                    />
                    <view v-else class="tenant-placeholder tenant-placeholder--featured">
                      <text class="tenant-placeholder__mark">{{ getTenantInitial(tenant) }}</text>
                    </view>
                    <view class="featured__gradient"></view>
                    <view class="featured__info">
                      <text class="featured__tag">{{ getTenantTags(tenant)[0] || '精英' }}</text>
                      <text class="featured__name">{{ tenant.theme?.storeName || tenant.name }}</text>
                      <text class="featured__meta">{{ tenant.address || '市中心' }} · {{ tenant.distance }}</text>
                    </view>
                  </view>
                </view>
              </view>
            </scroll-view>
          </view>

          <!-- Nearby Merchants -->
          <view class="section">
            <view class="section__head">
              <text class="section__title">附近商家</text>
              <view class="section__actions">
                <view class="chip">
                  <text class="chip__text">筛选</text>
                </view>
                <view class="chip">
                  <text class="chip__text">地图</text>
                </view>
              </view>
            </view>

            <view class="nearby">
              <view
                v-for="tenant in filteredList"
                :key="'n-' + tenant.id"
                class="nearby__item"
                @tap="selectTenant(tenant)"
              >
                <view class="nearby__thumb">
                  <RemoteImage
                    v-if="getTenantCover(tenant)"
                    :src="getTenantCover(tenant)"
                    class="nearby__thumb-img"
                    mode="aspectFill"
                  />
                  <view v-else class="tenant-placeholder tenant-placeholder--nearby">
                    <text class="tenant-placeholder__mark">{{ getTenantInitial(tenant) }}</text>
                  </view>
                </view>
                <view class="nearby__body">
                  <view class="nearby__head">
                    <text class="nearby__name">{{ tenant.theme?.storeName || tenant.name }}</text>
                    <view class="nearby__rating">
                      <text class="nearby__star">★</text>
                      <text class="nearby__score">{{ tenant.rating || '4.9' }}</text>
                    </view>
                  </view>
                  <view class="nearby__metas">
                    <view class="nearby__meta">
                      <text class="nearby__meta-icon">&#xe0c8;</text>
                      <text class="nearby__meta-text">{{ tenant.distance }}</text>
                    </view>
                    <view class="nearby__meta">
                      <text class="nearby__meta-icon">&#xe8b5;</text>
                      <text class="nearby__meta-text">{{ tenant.hours || '营业至 11 PM' }}</text>
                    </view>
                  </view>
                  <view class="nearby__tags">
                    <text
                      v-for="tag in getTenantTags(tenant)"
                      :key="tag"
                      class="nearby__tag"
                    >{{ tag }}</text>
                  </view>
                </view>
              </view>

              <view v-if="!filteredList.length" class="state">
                <text class="state__title">没有找到匹配场馆</text>
                <text class="state__desc">尝试更换关键词，或使用扫码进入。</text>
              </view>
            </view>
          </view>

          <!-- Partner Banner -->
          <view class="banner" @tap="goToApply">
            <view class="banner__bg"></view>
            <view class="banner__content">
              <text class="banner__title">扩展你的健身传奇</text>
              <view class="banner__btn">
                <text class="banner__btn-text">成为合作伙伴</text>
              </view>
            </view>
          </view>
        </template>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onShareAppMessage, onShareTimeline, onShow } from '@dcloudio/uni-app'
import RemoteImage from '@/components/remote-image.vue'
import { getApiOrigin } from '@/services/api'
import { buildSharePath, enableShareMenu } from '@/utils/share'

interface TenantTheme {
  logoUrl?: string
  bannerUrl?: string
  listImage?: string
  storeName?: string
}

interface Tenant {
  id: number
  name: string
  address?: string
  description?: string
  distance?: string
  rating?: string
  hours?: string
  tags?: string[]
  theme?: TenantTheme
}

const loading = ref(false)
const loadError = ref(false)
const loadErrorMessage = ref('')
const tenantList = ref<Tenant[]>([])
const searchKeyword = ref('')
const refreshing = ref(false)

const filteredList = computed(() => {
  const keyword = searchKeyword.value.trim().toLowerCase()
  if (!keyword) return tenantList.value
  return tenantList.value.filter((item) => {
    const name = (item.theme?.storeName || item.name || '').toLowerCase()
    const address = (item.address || '').toLowerCase()
    return name.includes(keyword) || address.includes(keyword)
  })
})

const getTenantCover = (tenant: Tenant) => {
  if (tenant.theme?.listImage) return tenant.theme.listImage
  if (tenant.theme?.bannerUrl) return tenant.theme.bannerUrl
  if (tenant.theme?.logoUrl) return tenant.theme.logoUrl
  return ''
}

const getTenantInitial = (tenant: Tenant) => {
  return String(tenant.theme?.storeName || tenant.name || '店').trim().slice(0, 1)
}

const getTenantTags = (tenant: Tenant): string[] => {
  if (tenant.tags?.length) return tenant.tags.slice(0, 3)
  return ['混合健身', '私人教练']
}

const loadTenantList = async () => {
  loading.value = true
  loadError.value = false
  loadErrorMessage.value = ''

  try {
    const response: any = await uni.request({
      url: `${getApiOrigin()}/api/tenant/public/list`,
      method: 'GET',
    })
    const result = Array.isArray(response) ? response[1] : response
    const body = result?.data
    const data = body?.data || body

    if (result?.statusCode === 200 && Array.isArray(data)) {
      tenantList.value = data.map((item: any, index: number) => ({
        ...item,
        distance: item.distance || `${(0.6 + index * 0.5).toFixed(1)}km`,
      }))
      return
    }

    tenantList.value = []
    loadError.value = true
    loadErrorMessage.value = '服务返回异常，请稍后重试。'
  } catch (error) {
    console.error('loadTenantList failed', error)
    tenantList.value = []
    loadError.value = true
    loadErrorMessage.value = '无法连接服务，请确认后端已启动。'
  } finally {
    loading.value = false
  }
}

const onRefresh = async () => {
  refreshing.value = true
  await loadTenantList()
  refreshing.value = false
}

const selectTenant = (tenant: Tenant) => {
  uni.setStorageSync('tenantId', String(tenant.id))
  uni.setStorageSync('selectedTenant', JSON.stringify(tenant))
  uni.navigateTo({ url: `/pages/common/login/login?tenant_id=${tenant.id}` })
}

const handleScan = () => {
  uni.scanCode({
    onlyFromCamera: false,
    success: (result) => {
      const matched = String(result.result || '').match(/tenant_id=(\d+)/)
      if (!matched?.[1]) {
        uni.showToast({ title: '无效的门店二维码', icon: 'none' })
        return
      }
      const tenantId = matched[1]
      uni.setStorageSync('tenantId', tenantId)
      uni.navigateTo({ url: `/pages/common/login/login?tenant_id=${tenantId}` })
    },
    fail: () => {
      uni.showToast({ title: '已取消扫码', icon: 'none' })
    },
  })
}

const goToApply = () => {
  uni.navigateTo({ url: '/pages/tenant-apply/index' })
}

onLoad(() => {
  enableShareMenu()
})

onShow(() => {
  loadTenantList()
})

onShareAppMessage(() => ({
  title: '发现一个训练场馆',
  path: buildSharePath('/pages/tenant-select/index'),
}))

onShareTimeline(() => ({
  title: '发现一个训练场馆',
  query: '',
}))
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: var(--bg-primary, #f8f9fa);
}

/* ── Glass Nav ── */
.nav {
  position: sticky;
  top: 0;
  z-index: 50;
  background: rgba(243, 244, 245, 0.7);
  backdrop-filter: blur(32rpx);
  -webkit-backdrop-filter: blur(32rpx);
  border-bottom: 1rpx solid rgba(0, 0, 0, 0.04);
}

.nav__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 32rpx;
  height: calc(140rpx + env(safe-area-inset-top, 0px));
  padding-top: calc(40rpx + env(safe-area-inset-top, 0px));
}

.nav__left {
  display: flex;
  align-items: center;
  gap: 20rpx;
}

.nav__icon {
  font-family: 'Material Symbols Outlined', sans-serif;
  font-size: 44rpx;
  color: var(--text-color, #191c1d);
}

.nav__brand {
  font-size: 40rpx;
  font-weight: 900;
  letter-spacing: -2rpx;
  color: var(--text-color, #191c1d);
}

/* ── Scroll ── */
.page__scroll {
  height: 100vh;
}

.page__body {
  padding: calc(16rpx) 0 calc(40rpx + env(safe-area-inset-bottom, 0px));
}

/* ── Search ── */
.search {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 24rpx 32rpx 40rpx;
}

.search__bar {
  flex: 1;
  display: flex;
  align-items: center;
  height: 88rpx;
  padding: 0 24rpx;
  background: var(--surface-low, #f3f4f5);
  border-radius: 16rpx;
  border: 1rpx solid rgba(0, 0, 0, 0.06);
}

.search__icon {
  font-family: 'Material Symbols Outlined', sans-serif;
  font-size: 40rpx;
  color: var(--text-muted, #4b463b);
  margin-right: 16rpx;
}

.search__input {
  flex: 1;
  font-size: 28rpx;
  color: var(--text-color, #191c1d);
  background: transparent;
  border: none;
}

.search__placeholder {
  color: var(--text-muted, #7c776a);
}

.search__scan {
  width: 88rpx;
  height: 88rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--surface-lowest, #fff);
  border-radius: 16rpx;
  border: 1rpx solid rgba(0, 0, 0, 0.06);
}

.search__scan-icon {
  font-family: 'Material Symbols Outlined', sans-serif;
  font-size: 44rpx;
  color: var(--primary-color, #6a5e31);
}

/* ── Section ── */
.section {
  margin-bottom: 48rpx;
}

.section__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  padding: 0 32rpx;
  margin-bottom: 28rpx;
}

.section__head-left {
  display: flex;
  flex-direction: column;
}

.section__label {
  font-size: 20rpx;
  letter-spacing: 4rpx;
  text-transform: uppercase;
  color: var(--primary-color, #6a5e31);
  margin-bottom: 4rpx;
  font-weight: 700;
}

.section__title {
  font-size: 36rpx;
  font-weight: 700;
  color: var(--text-color, #191c1d);
}

.section__more {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--primary-color, #6a5e31);
  border-bottom: 2rpx solid rgba(106, 94, 49, 0.3);
  padding-bottom: 4rpx;
}

.section__actions {
  display: flex;
  gap: 12rpx;
}

/* ── Chip ── */
.chip {
  padding: 14rpx 24rpx;
  background: var(--surface-high, #e7e8e9);
  border-radius: 999rpx;
  border: 1rpx solid rgba(0, 0, 0, 0.04);
}

.chip__text {
  font-size: 22rpx;
  font-weight: 700;
  color: var(--text-color, #191c1d);
}

/* ── Featured Cards (横滑推荐) ── */
.featured {
  white-space: nowrap;
  padding-left: 32rpx;
}

.featured__row {
  display: inline-flex;
  gap: 28rpx;
  padding-right: 32rpx;
  padding-bottom: 16rpx;
}

.featured__card {
  flex: none;
  width: 420rpx;
}

.featured__card--offset {
  margin-top: 48rpx;
}

.featured__img-wrap {
  position: relative;
  width: 100%;
  height: 560rpx;
  border-radius: 24rpx;
  overflow: hidden;
  background: var(--surface-high, #e7e8e9);
}

.featured__img {
  width: 100%;
  height: 100%;
}

.tenant-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background:
    radial-gradient(circle at 24% 18%, rgba(255, 255, 255, 0.88), transparent 28%),
    linear-gradient(135deg, #e8e2d2 0%, #b8ab83 48%, #5f624f 100%);
}

.tenant-placeholder__mark {
  width: 118rpx;
  height: 118rpx;
  border-radius: 34rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.72);
  border: 1rpx solid rgba(255, 255, 255, 0.8);
  color: #4b463b;
  font-size: 56rpx;
  line-height: 118rpx;
  font-weight: 900;
  box-shadow: 0 18rpx 44rpx rgba(44, 45, 36, 0.18);
}

.tenant-placeholder--nearby .tenant-placeholder__mark {
  width: 82rpx;
  height: 82rpx;
  border-radius: 24rpx;
  font-size: 38rpx;
  line-height: 82rpx;
}

.featured__gradient {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.6), transparent 50%);
}

.featured__info {
  position: absolute;
  bottom: 24rpx;
  left: 24rpx;
  right: 24rpx;
  z-index: 1;
}

.featured__tag {
  display: inline-block;
  padding: 6rpx 16rpx;
  background: rgba(130, 116, 69, 0.9);
  border-radius: 999rpx;
  font-size: 20rpx;
  font-weight: 700;
  color: #fff;
  margin-bottom: 12rpx;
}

.featured__name {
  display: block;
  font-size: 36rpx;
  font-weight: 700;
  color: #fff;
  white-space: normal;
  line-height: 1.3;
}

.featured__meta {
  display: block;
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.8);
  margin-top: 6rpx;
}

/* ── Nearby List ── */
.nearby {
  padding: 0 32rpx;
}

.nearby__item {
  display: flex;
  gap: 24rpx;
  align-items: flex-start;
  padding-bottom: 32rpx;
  margin-bottom: 32rpx;
  border-bottom: 1rpx solid rgba(0, 0, 0, 0.04);
}

.nearby__item:last-child {
  border-bottom: none;
  margin-bottom: 0;
}

.nearby__thumb {
  width: 200rpx;
  height: 200rpx;
  flex-shrink: 0;
  border-radius: 16rpx;
  overflow: hidden;
  background: var(--surface-low, #f3f4f5);
}

.nearby__thumb-img {
  width: 100%;
  height: 100%;
}

.nearby__body {
  flex: 1;
  min-width: 0;
}

.nearby__head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12rpx;
  margin-bottom: 12rpx;
}

.nearby__name {
  flex: 1;
  font-size: 30rpx;
  font-weight: 700;
  color: var(--text-color, #191c1d);
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.nearby__rating {
  display: flex;
  align-items: center;
  gap: 6rpx;
  padding: 6rpx 14rpx;
  background: rgba(106, 94, 49, 0.06);
  border-radius: 999rpx;
  flex-shrink: 0;
}

.nearby__star {
  font-size: 22rpx;
  color: var(--primary-color, #6a5e31);
}

.nearby__score {
  font-size: 22rpx;
  font-weight: 700;
  color: var(--primary-color, #6a5e31);
}

.nearby__metas {
  display: flex;
  align-items: center;
  gap: 24rpx;
  margin-bottom: 16rpx;
}

.nearby__meta {
  display: flex;
  align-items: center;
  gap: 4rpx;
}

.nearby__meta-icon {
  font-family: 'Material Symbols Outlined', sans-serif;
  font-size: 28rpx;
  color: var(--text-muted, #7c776a);
}

.nearby__meta-text {
  font-size: 24rpx;
  color: var(--text-muted, #4b463b);
}

.nearby__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.nearby__tag {
  padding: 8rpx 18rpx;
  background: var(--surface-low, #f3f4f5);
  border-radius: 999rpx;
  font-size: 20rpx;
  font-weight: 700;
  color: var(--text-muted, #4b463b);
}

/* ── States ── */
.state {
  padding: 80rpx 32rpx;
  text-align: center;
}

.state__title {
  display: block;
  font-size: 32rpx;
  font-weight: 700;
  color: var(--text-color, #191c1d);
}

.state__desc {
  display: block;
  margin: 16rpx 0 32rpx;
  font-size: 26rpx;
  line-height: 1.6;
  color: var(--text-muted, #7c776a);
}

.state__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 20rpx 48rpx;
  background: var(--primary-color, #6a5e31);
  border-radius: 16rpx;
}

.state__btn-text {
  font-size: 26rpx;
  font-weight: 700;
  color: #fff;
}

/* ── Partner Banner ── */
.banner {
  position: relative;
  margin: 48rpx 32rpx 0;
  height: 320rpx;
  border-radius: 24rpx;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.banner__bg {
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, #2e3132 0%, #191c1d 100%);
}

.banner__content {
  position: relative;
  z-index: 1;
  text-align: center;
  padding: 0 40rpx;
}

.banner__title {
  display: block;
  font-size: 40rpx;
  font-weight: 900;
  letter-spacing: -1rpx;
  color: #fff;
  margin-bottom: 32rpx;
}

.banner__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 22rpx 56rpx;
  background: #fff;
  border-radius: 16rpx;
}

.banner__btn-text {
  font-size: 22rpx;
  font-weight: 700;
  letter-spacing: 2rpx;
  color: #191c1d;
}
</style>
