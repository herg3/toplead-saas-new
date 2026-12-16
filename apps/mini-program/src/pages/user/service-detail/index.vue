<template>
  <view class="service-detail-page">
    <PageTopBar title="服务详情" fallback-url="/pages/user/home/index" />

    <LoadingSpinner v-if="loading" text="正在加载服务详情..." />

    <scroll-view v-else scroll-y class="service-detail-page__scroll">
      <view class="service-detail-page__inner">
        <view class="service-detail-page__hero">
          <RemoteImage
            :src="service.coverImage"
            class="service-detail-page__hero-image"
            mode="aspectFill"
            fallback="/static/placeholder.png"
          />
          <view class="service-detail-page__hero-mask"></view>
          <view class="service-detail-page__hero-content">
            <text class="service-detail-page__hero-title">{{ service.name }}</text>
            <text class="service-detail-page__hero-desc">{{ service.description }}</text>
          </view>
        </view>

        <view class="service-detail-page__section">
          <text class="service-detail-page__section-title">服务介绍</text>
          <text class="service-detail-page__section-body">
            {{ service.detailContent || service.description || '暂无服务介绍' }}
          </text>
        </view>

        <view v-if="service.relatedCourseCount > 0" class="service-detail-page__section">
          <text class="service-detail-page__section-title">关联课程</text>
          <text class="service-detail-page__section-body">
            当前服务已关联 {{ service.relatedCourseCount }} 门课程，可在课程页继续查看与预约。
          </text>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import LoadingSpinner from '@/components/loading-spinner.vue'
import PageTopBar from '@/components/page-top-bar.vue'
import RemoteImage from '@/components/remote-image.vue'
import { getApiOrigin } from '@/services/api'
import { get } from '@/utils/request'
import { resolveImageUrl } from '@/utils/image'

interface ServiceInfo {
  id: number
  name: string
  description: string
  detailContent: string
  coverImage: string
  relatedCourseCount: number
}

const loading = ref(false)
const service = ref<ServiceInfo>({
  id: 0,
  name: '',
  description: '',
  detailContent: '',
  coverImage: '/static/placeholder.png',
  relatedCourseCount: 0,
})

const loadService = async (id: number) => {
  loading.value = true
  try {
    const tenantId = Number(uni.getStorageSync('tenantId') || 1)
    const data: any = await get(`/service/public/${id}`, { tenantId }, { showLoading: false, showError: false })
    service.value = {
      id: Number(data?.id || 0),
      name: String(data?.name || '服务项目'),
      description: String(data?.description || ''),
      detailContent: String(data?.detailContent || ''),
      coverImage: resolveImageUrl(data?.coverImage, getApiOrigin(), '/static/placeholder.png'),
      relatedCourseCount: Array.isArray(data?.relatedCourses) ? data.relatedCourses.length : 0,
    }
  } catch (error) {
    console.error('loadService failed', error)
    uni.showToast({
      title: '加载服务失败',
      icon: 'none',
    })
  } finally {
    loading.value = false
  }
}

onLoad((options: any) => {
  const id = Number(options?.id || 0)
  if (!id) {
    uni.showToast({
      title: '服务参数错误',
      icon: 'none',
    })
    return
  }
  loadService(id)
})
</script>

<style lang="scss" scoped>
.service-detail-page {
  min-height: 100vh;

  &__scroll {
    height: 100vh;
  }

  &__inner {
    padding: 24rpx 24rpx calc(120rpx + env(safe-area-inset-bottom));
  }

  &__hero,
  &__section {
    border-radius: 28rpx;
    overflow: hidden;
    border: 1rpx solid var(--border-color);
    background: var(--surface-color);
    box-shadow: var(--card-shadow);
  }

  &__hero {
    position: relative;
    min-height: 360rpx;
  }

  &__hero-image {
    width: 100%;
    height: 360rpx;
  }

  &__hero-mask {
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, rgba(19, 19, 19, 0.12), rgba(19, 19, 19, 0.82));
  }

  &__hero-content {
    position: absolute;
    left: 24rpx;
    right: 24rpx;
    bottom: 24rpx;
  }

  &__hero-title {
    display: block;
    font-size: 40rpx;
    font-weight: 900;
    color: #fff8ef;
  }

  &__hero-desc {
    display: block;
    margin-top: 12rpx;
    font-size: 24rpx;
    line-height: 1.7;
    color: rgba(255, 248, 239, 0.82);
  }

  &__section {
    margin-top: 22rpx;
    padding: 28rpx 24rpx;
  }

  &__section-title {
    display: block;
    margin-bottom: 16rpx;
    font-size: 28rpx;
    font-weight: 700;
    color: var(--text-color);
  }

  &__section-body {
    font-size: 24rpx;
    line-height: 1.8;
    color: var(--text-secondary);
  }
}
</style>
