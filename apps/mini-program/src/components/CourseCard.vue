<template>
  <view class="course-card" @click="handleClick">
    <view class="course-card__media">
      <RemoteImage
        :src="course.coverImage || '/static/default-course.png'"
        mode="aspectFill"
        class="course-card__media-image"
        fallback="/static/default-course.png"
      />
      <view class="course-card__overlay"></view>

      <view class="course-card__chips">
        <text class="course-card__chip">{{ course.type === 'GROUP' ? 'Group Class' : 'Private Coach' }}</text>
      </view>

      <view class="course-card__content">
        <text class="course-card__name">{{ course.name }}</text>
        <view class="course-card__meta-row">
          <view class="course-card__coach" v-if="course.coachName">
            <view class="course-card__coach-dot"></view>
            <text class="course-card__meta-text">{{ course.coachName }}</text>
          </view>
          <text class="course-card__time">{{ formatRange(course.startTime, course.endTime) }}</text>
        </view>
        <text class="course-card__capacity" :class="{ 'course-card__capacity--full': remainingCapacity <= 0 }">
          {{ remainingCapacity <= 0 ? 'FULL' : `${remainingCapacity} spots left` }}
        </text>
      </view>
    </view>

    <view class="course-card__footer">
      <slot name="action">
        <ThemeButton
          type="primary"
          size="large"
          block
          :disabled="remainingCapacity <= 0"
          @click.stop="handleBook"
        >
          {{ remainingCapacity <= 0 ? 'Waiting List' : 'Book' }}
        </ThemeButton>
      </slot>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Course } from '@/types'
import RemoteImage from './remote-image.vue'
import ThemeButton from './theme-button.vue'

interface Props {
  course: Course
}

const props = defineProps<Props>()
const emit = defineEmits<{ click: []; book: [] }>()

const remainingCapacity = computed(() => Math.max(0, Number(props.course.capacity || 0) - Number(props.course.bookedCount || 0)))

const formatRange = (start?: string, end?: string) => {
  if (!start) return ''
  const startDate = new Date(start)
  const endDate = end ? new Date(end) : null
  if (Number.isNaN(startDate.getTime())) return ''
  const pad = (value: number) => String(value).padStart(2, '0')
  const startText = `${pad(startDate.getHours())}:${pad(startDate.getMinutes())}`
  if (!endDate || Number.isNaN(endDate.getTime())) return startText
  return `${startText} - ${pad(endDate.getHours())}:${pad(endDate.getMinutes())}`
}

const handleClick = () => emit('click')
const handleBook = () => emit('book')
</script>

<style lang="scss" scoped>
.course-card {
  border-radius: 30rpx;
  overflow: hidden;
  background: var(--surface-color);
  border: 1rpx solid var(--border-color);
  box-shadow: var(--card-shadow);

  &__media {
    position: relative;
    min-height: 328rpx;
  }

  &__media-image {
    width: 100%;
    height: 328rpx;
    display: block;
    background: linear-gradient(135deg, rgba(215, 198, 144, 0.14), rgba(159, 144, 94, 0.36));
  }

  &__overlay {
    position: absolute;
    inset: 0;
    background: var(--hero-overlay);
  }

  &__chips {
    position: absolute;
    top: 20rpx;
    left: 20rpx;
    z-index: 2;
  }

  &__chip {
    display: inline-flex;
    align-items: center;
    padding: 10rpx 18rpx;
    border-radius: 999rpx;
    background: rgba(19, 19, 19, 0.62);
    border: 1rpx solid rgba(255, 255, 255, 0.1);
    font-size: 20rpx;
    color: #f2ead8;
    letter-spacing: 1rpx;
    text-transform: uppercase;
  }

  &__content {
    position: absolute;
    left: 22rpx;
    right: 22rpx;
    bottom: 20rpx;
    z-index: 2;
  }

  &__name {
    display: block;
    font-size: 42rpx;
    line-height: 1.08;
    font-weight: 800;
    color: #fff9ef;
    text-shadow: 0 6rpx 18rpx rgba(0, 0, 0, 0.22);
  }

  &__meta-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16rpx;
    margin-top: 16rpx;
  }

  &__coach {
    display: inline-flex;
    align-items: center;
    gap: 8rpx;
    min-width: 0;
  }

  &__coach-dot {
    width: 20rpx;
    height: 20rpx;
    border-radius: 50%;
    background: rgba(255, 249, 239, 0.92);
    flex-shrink: 0;
  }

  &__meta-text,
  &__time,
  &__capacity {
    font-size: 24rpx;
    font-weight: 600;
  }

  &__meta-text {
    color: rgba(255, 249, 239, 0.88);
  }

  &__time,
  &__capacity {
    color: var(--primary-color);
  }

  &__capacity {
    display: block;
    margin-top: 8rpx;
    text-align: right;
    letter-spacing: 0.5rpx;
  }

  &__capacity--full {
    color: #d98d7f;
  }

  &__footer {
    padding: 16rpx;
    background: var(--surface-color);
  }
}
</style>
