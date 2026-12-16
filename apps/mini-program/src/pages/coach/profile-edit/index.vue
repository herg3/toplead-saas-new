<template>
  <view class="page" :style="pageStyle">
    <PageTopBar title="编辑教练资料" fallback-url="/pages/coach/profile/index" />

    <LoadingSpinner v-if="loading" text="加载中..." />

    <scroll-view v-else scroll-y class="page__scroll">
      <view class="page__inner">
        <!-- Hero -->
        <view
          class="page__hero"
          :style="{
            background: `linear-gradient(135deg, ${tc.primaryColor}24, ${tc.secondaryColor}0A), ${tc.surfaceColor}`,
            borderColor: tc.outlineColor,
            boxShadow: tc.cardShadow,
          }"
        >
          <text :style="{ color: tc.primaryColor, fontSize: '18rpx', letterSpacing: '3rpx', display: 'block' }">COACH PROFILE</text>
          <text class="page__title" :style="{ color: tc.textColor }">完善你的教练资料</text>
          <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx', lineHeight: '1.7', display: 'block', marginTop: '12rpx' }">
            学员可以通过你的资料了解你的专长和授课风格。
          </text>
        </view>

        <!-- 头像 -->
        <view class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <view class="page__item page__item--avatar" @tap="uploadAvatar">
            <view class="page__item-main">
              <text :style="{ color: tc.textColor, fontSize: '28rpx', fontWeight: '700', display: 'block' }">头像</text>
              <text :style="{ color: tc.textSecondaryColor, fontSize: '22rpx', display: 'block', marginTop: '8rpx' }">点击上传新头像</text>
            </view>
            <view class="page__avatar-wrap">
              <RemoteImage
                :src="avatarPreviewUrl"
                mode="aspectFill"
                class="page__avatar"
                fallback="/static/avatar-default.png"
              />
              <text :style="{ color: tc.textMutedColor, fontSize: '32rpx' }">›</text>
            </view>
          </view>

          <!-- 姓名 -->
          <view class="page__item" :style="{ borderColor: tc.outlineColor }">
            <text :style="{ color: tc.textColor, fontSize: '28rpx', fontWeight: '700' }">姓名</text>
            <input
              v-model="formData.name"
              type="text"
              placeholder="请输入姓名"
              class="page__input"
              :style="{ color: tc.textColor }"
            />
          </view>
        </view>

        <!-- 擅长领域 -->
        <view class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <text class="page__section-title" :style="{ color: tc.textColor }">擅长领域</text>
          <view class="page__chips">
            <view
              v-for="item in specialtyOptions"
              :key="item"
              class="page__chip"
              :style="selectedSpecialties.includes(item)
                ? { background: `${tc.primaryColor}1F`, borderColor: tc.primaryColor, color: tc.primaryColor }
                : { background: tc.softFillColor, borderColor: tc.outlineColor, color: tc.textSecondaryColor }"
              @click="toggleSpecialty(item)"
            >
              {{ item }}
            </view>
          </view>
        </view>

        <!-- 个人介绍 -->
        <view class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <text class="page__section-title" :style="{ color: tc.textColor }">个人介绍</text>
          <textarea
            v-model="formData.introduction"
            placeholder="请输入个人介绍"
            class="page__textarea"
            :style="{ color: tc.textColor, background: tc.softFillColor, borderColor: tc.outlineColor }"
            maxlength="200"
          />
          <text :style="{ color: tc.textMutedColor, fontSize: '22rpx', display: 'block', marginTop: '10rpx', textAlign: 'right' }">
            {{ formData.introduction?.length || 0 }}/200
          </text>
        </view>

        <!-- 可上课时间段 -->
        <view class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <text class="page__section-title" :style="{ color: tc.textColor }">可上课时间段</text>
          <view class="page__time-grid">
            <view v-for="day in weekDays" :key="day.value" class="page__time-row">
              <text :style="{ color: tc.textColor, fontSize: '24rpx', fontWeight: '600', width: '80rpx', flexShrink: '0' }">{{ day.label }}</text>
              <view class="page__time-periods">
                <view
                  v-for="period in timePeriods"
                  :key="period.value"
                  class="page__time-period"
                  :style="isTimeSlotSelected(day.value, period.value)
                    ? { background: `${tc.primaryColor}1F`, borderColor: tc.primaryColor, color: tc.primaryColor }
                    : { background: tc.softFillColor, borderColor: tc.outlineColor, color: tc.textSecondaryColor }"
                  @click="toggleTimeSlot(day.value, period.value)"
                >
                  {{ period.label }}
                </view>
              </view>
            </view>
          </view>
        </view>
      </view>
    </scroll-view>

    <view v-if="!loading" class="page__footer">
      <ThemeButton type="primary" size="large" block :loading="saving" @click="saveCoachInfo">
        保存资料
      </ThemeButton>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { usePageTheme } from '@/utils/page-theme'
import { coachPageGuard } from '@/utils/coach-auth'
import { getCoachProfile, updateCoachProfile } from '@/services/coach-service'
import { uploadImage } from '@/services/upload-service'
import type { CoachProfile } from '@/types/coach'
import PageTopBar from '@/components/page-top-bar.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import ThemeButton from '@/components/theme-button.vue'
import RemoteImage from '@/components/remote-image.vue'

const { tc, pageStyle } = usePageTheme()

const specialtyOptions = [
  '瑜伽', '普拉提', '力量训练', '有氧运动',
  '拳击', '舞蹈', '游泳', '跑步',
  '功能性训练', '康复训练', '体态矫正', '减脂塑形',
]

const weekDays = [
  { label: '周一', value: 1 },
  { label: '周二', value: 2 },
  { label: '周三', value: 3 },
  { label: '周四', value: 4 },
  { label: '周五', value: 5 },
  { label: '周六', value: 6 },
  { label: '周日', value: 0 },
]

const timePeriods = [
  { label: '上午', value: 'morning' },
  { label: '下午', value: 'afternoon' },
  { label: '晚上', value: 'evening' },
]

const loading = ref(false)
const saving = ref(false)
const avatarPreviewUrl = ref('')

const formData = ref<CoachProfile>({
  id: '',
  name: '',
  avatar: '',
  specialty: '',
  introduction: '',
  availableTimeSlots: [],
})

const selectedSpecialties = computed({
  get: () => (formData.value.specialty ? formData.value.specialty.split('、') : []),
  set: (v: string[]) => { formData.value.specialty = v.join('、') },
})

const loadCoachInfo = async () => {
  loading.value = true
  try {
    const profile = await getCoachProfile()
    formData.value = {
      ...profile,
      avatar: profile.avatarRaw || profile.avatar || '',
    }
    avatarPreviewUrl.value = profile.avatar || formData.value.avatar || ''
  } catch (error) {
    console.error('加载教练信息失败:', error)
    uni.showToast({ title: '加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

const uploadAvatar = () => {
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success: async (res) => {
      uni.showLoading({ title: '上传中...' })
      try {
        const url = await uploadImage(res.tempFilePaths[0])
        formData.value.avatar = url
        avatarPreviewUrl.value = url
        uni.showToast({ title: '上传成功', icon: 'success' })
      } catch (error) {
        uni.showToast({ title: '上传失败', icon: 'none' })
      } finally {
        uni.hideLoading()
      }
    },
  })
}

const toggleSpecialty = (item: string) => {
  const list = [...selectedSpecialties.value]
  const idx = list.indexOf(item)
  if (idx > -1) list.splice(idx, 1)
  else list.push(item)
  selectedSpecialties.value = list
}

const isTimeSlotSelected = (day: number, period: string) => {
  return formData.value.availableTimeSlots?.some((s) => s.dayOfWeek === day && s.period === period)
}

const toggleTimeSlot = (day: number, period: string) => {
  const slots = formData.value.availableTimeSlots || []
  const idx = slots.findIndex((s) => s.dayOfWeek === day && s.period === period)
  if (idx > -1) slots.splice(idx, 1)
  else slots.push({ dayOfWeek: day, period })
  formData.value.availableTimeSlots = [...slots]
}

const saveCoachInfo = async () => {
  if (!formData.value.name?.trim()) {
    uni.showToast({ title: '请输入姓名', icon: 'none' })
    return
  }
  if (selectedSpecialties.value.length === 0) {
    uni.showToast({ title: '请选择擅长领域', icon: 'none' })
    return
  }
  saving.value = true
  try {
    await updateCoachProfile(formData.value)
    uni.showToast({ title: '保存成功', icon: 'success' })
    setTimeout(() => uni.navigateBack(), 1500)
  } catch (error) {
    uni.showToast({ title: '保存失败', icon: 'none' })
  } finally {
    saving.value = false
  }
}

onShow(() => {
  if (!coachPageGuard()) return
  loadCoachInfo()
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;

  &__scroll { height: 100vh; }

  &__inner {
    padding: 132rpx 24rpx calc(180rpx + env(safe-area-inset-bottom));
  }

  &__hero {
    border-radius: 28rpx;
    border: 1rpx solid;
    padding: 32rpx 28rpx;
    margin-bottom: 22rpx;
  }

  &__title {
    display: block;
    margin-top: 14rpx;
    font-size: 38rpx;
    font-weight: 900;
    line-height: 1.24;
  }

  &__section {
    border-radius: 28rpx;
    border: 1rpx solid;
    padding: 28rpx 24rpx;
    margin-bottom: 22rpx;
    overflow: hidden;
  }

  &__section-title {
    display: block;
    font-size: 28rpx;
    font-weight: 800;
    margin-bottom: 20rpx;
  }

  &__item {
    padding: 24rpx 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18rpx;
  }

  &__item + &__item {
    border-top: 1rpx solid;
  }

  &__item-main {
    flex: 1;
    min-width: 0;
  }

  &__avatar-wrap {
    display: flex;
    align-items: center;
    gap: 14rpx;
  }

  &__avatar {
    width: 104rpx;
    height: 104rpx;
    border-radius: 22rpx;
  }

  &__input {
    flex: 1;
    text-align: right;
    font-size: 26rpx;
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 14rpx;
  }

  &__chip {
    padding: 14rpx 28rpx;
    border-radius: 999rpx;
    font-size: 24rpx;
    border: 1rpx solid;
  }

  &__textarea {
    width: 100%;
    min-height: 180rpx;
    padding: 20rpx;
    font-size: 26rpx;
    border: 1rpx solid;
    border-radius: 20rpx;
    line-height: 1.6;
  }

  &__time-grid {
    display: flex;
    flex-direction: column;
    gap: 14rpx;
  }

  &__time-row {
    display: flex;
    align-items: center;
    gap: 14rpx;
  }

  &__time-periods {
    flex: 1;
    display: flex;
    gap: 10rpx;
  }

  &__time-period {
    flex: 1;
    padding: 14rpx;
    text-align: center;
    font-size: 22rpx;
    border: 1rpx solid;
    border-radius: 14rpx;
  }

  &__footer {
    position: fixed;
    left: 24rpx;
    right: 24rpx;
    bottom: calc(24rpx + env(safe-area-inset-bottom));
    z-index: 90;
  }
}
</style>
