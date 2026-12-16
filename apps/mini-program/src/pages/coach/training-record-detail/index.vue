<template>
  <view class="page" :style="pageStyle">
    <PageTopBar title="训练档案" fallback-url="/pages/coach/students/index" />

    <LoadingSpinner v-if="loading" text="加载档案中..." />

    <scroll-view v-else-if="record" scroll-y class="page__scroll">
      <view class="page__inner">
        <view class="page__hero" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <RemoteImage
            :src="record.courseCoverImage || record.images?.[0]?.imageUrl"
            mode="aspectFill"
            class="page__cover"
            fallback="/static/course-default.png"
          />
          <view class="page__hero-body">
            <text class="page__title" :style="{ color: tc.textColor }">{{ record.courseName }}</text>
            <text class="page__meta" :style="{ color: tc.textMutedColor }">{{ formatDateTime(record.trainedAt) }}</text>
            <text class="page__meta" :style="{ color: tc.textMutedColor }">{{ record.location || '场地待定' }}</text>
          </view>
        </view>

        <view class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <view class="page__section-head">
            <text class="page__section-title" :style="{ color: tc.textColor }">课堂图片</text>
            <button v-if="!readonly" class="page__upload" :style="{ background: tc.primaryColor, color: '#211a13' }" @tap="handleUploadImage">
              上传图片
            </button>
          </view>

          <view v-if="record.images.length > 0" class="page__image-grid">
            <view v-for="image in record.images" :key="image.id" class="page__image-wrap">
              <RemoteImage :src="image.imageUrl" mode="aspectFill" class="page__image" fallback="/static/course-default.png" />
              <text class="page__image-role" :style="{ background: tc.surfaceColor, color: tc.textSecondaryColor }">
                {{ image.uploaderRole === 'COACH' ? '教练' : '会员' }}
              </text>
            </view>
          </view>
          <EmptyState v-else icon="•" title="暂无图片" subtitle="上传学员上课图片后会显示在这里" />
        </view>

        <view class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <text class="page__section-title page__section-title--spaced" :style="{ color: tc.textColor }">会员训练笔记</text>
          <text class="page__note" :style="{ color: record.memberNote ? tc.textSecondaryColor : tc.textMutedColor }">
            {{ record.memberNote || '会员暂未填写训练笔记' }}
          </text>
        </view>

        <view class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <text class="page__section-title page__section-title--spaced" :style="{ color: tc.textColor }">教练备注</text>
          <text v-if="readonly" class="page__note" :style="{ color: record.coachNote ? tc.textSecondaryColor : tc.textMutedColor }">
            {{ record.coachNote || '教练暂未填写备注' }}
          </text>
          <textarea
            v-else
            v-model="coachNote"
            class="page__textarea"
            :style="{ background: tc.surfaceLowColor, color: tc.textColor }"
            placeholder="记录本次训练重点、动作问题和下次建议"
            maxlength="1000"
          />
          <button v-if="!readonly" class="page__save" :style="{ background: tc.primaryColor, color: '#211a13' }" :disabled="savingNote" @tap="handleSaveNote">
            {{ savingNote ? '保存中...' : '保存备注' }}
          </button>
        </view>
      </view>
    </scroll-view>

    <EmptyState v-else icon="•" title="档案不存在" subtitle="该训练档案可能已被删除或无权限访问" :showButton="true" buttonText="返回" @click="goBack" />
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { usePageTheme } from '@/utils/page-theme'
import { coachPageGuard } from '@/utils/coach-auth'
import PageTopBar from '@/components/page-top-bar.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import EmptyState from '@/components/empty-state.vue'
import RemoteImage from '@/components/remote-image.vue'
import {
  addCoachTrainingRecordImage,
  getCoachTrainingRecordDetail,
  updateCoachTrainingRecordNote,
  type TrainingRecordItem,
} from '@/services/training-record-service'
import { uploadTrainingImage } from '@/services/upload-service'
import { formatDateTime } from '@/utils/formatters'

const { tc, pageStyle } = usePageTheme()

const recordId = ref(0)
const readonly = ref(false)
const loading = ref(false)
const savingNote = ref(false)
const record = ref<TrainingRecordItem | null>(null)
const coachNote = ref('')

const loadRecord = async () => {
  if (!recordId.value) return
  loading.value = true
  try {
    const detail = await getCoachTrainingRecordDetail(recordId.value)
    record.value = detail
    coachNote.value = detail.coachNote || ''
  } catch (error) {
    console.error('加载训练档案失败:', error)
    record.value = null
    uni.showToast({ title: '加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

const handleUploadImage = () => {
  if (readonly.value) {
    uni.showToast({ title: '历史档案仅支持查看', icon: 'none' })
    return
  }
  if (!record.value) return
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success: async (res) => {
      const filePath = res.tempFilePaths?.[0]
      if (!filePath) return
      uni.showLoading({ title: '上传中...' })
      try {
        const imageUrl = await uploadTrainingImage(filePath)
        record.value = await addCoachTrainingRecordImage(recordId.value, imageUrl)
        uni.showToast({ title: '上传成功', icon: 'success' })
      } catch (error: any) {
        uni.showToast({ title: error?.message || '上传失败', icon: 'none' })
      } finally {
        uni.hideLoading()
      }
    },
  })
}

const handleSaveNote = async () => {
  if (readonly.value) {
    uni.showToast({ title: '历史档案仅支持查看', icon: 'none' })
    return
  }
  if (!record.value || savingNote.value) return
  savingNote.value = true
  try {
    record.value = await updateCoachTrainingRecordNote(recordId.value, coachNote.value)
    coachNote.value = record.value.coachNote || ''
    uni.showToast({ title: '保存成功', icon: 'success' })
  } catch (error: any) {
    uni.showToast({ title: error?.message || '保存失败', icon: 'none' })
  } finally {
    savingNote.value = false
  }
}

const goBack = () => uni.navigateBack()

onLoad((options: any) => {
  recordId.value = Number(options?.id || 0)
  readonly.value = options?.readonly === '1' || options?.readonly === 'true'
})

onShow(() => {
  if (!coachPageGuard()) return
  loadRecord()
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;

  &__scroll {
    height: 100vh;
  }

  &__inner {
    padding: 24rpx 24rpx calc(120rpx + env(safe-area-inset-bottom));
  }

  &__hero,
  &__section {
    border: 1rpx solid transparent;
    border-radius: 28rpx;
  }

  &__hero {
    display: flex;
    gap: 22rpx;
    padding: 24rpx;
  }

  &__cover {
    width: 172rpx;
    height: 128rpx;
    border-radius: 20rpx;
    flex-shrink: 0;
  }

  &__hero-body {
    flex: 1;
    min-width: 0;
  }

  &__title {
    display: block;
    font-size: 32rpx;
    font-weight: 900;
    line-height: 1.35;
  }

  &__meta {
    display: block;
    margin-top: 8rpx;
    font-size: 24rpx;
  }

  &__section {
    margin-top: 22rpx;
    padding: 24rpx;
  }

  &__section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 18rpx;
  }

  &__section-title {
    font-size: 28rpx;
    font-weight: 900;
  }

  &__section-title--spaced {
    display: block;
    margin-bottom: 18rpx;
  }

  &__upload,
  &__save {
    margin: 0;
    border: 0;
    border-radius: 999rpx;
    font-size: 24rpx;
    font-weight: 800;
    line-height: 1;
  }

  &__upload {
    padding: 16rpx 24rpx;
  }

  &__image-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 16rpx;
  }

  &__image-wrap {
    position: relative;
    height: 220rpx;
    border-radius: 22rpx;
    overflow: hidden;
  }

  &__image {
    width: 100%;
    height: 100%;
  }

  &__image-role {
    position: absolute;
    left: 12rpx;
    bottom: 12rpx;
    padding: 6rpx 14rpx;
    border-radius: 999rpx;
    font-size: 20rpx;
  }

  &__note {
    display: block;
    font-size: 26rpx;
    line-height: 1.7;
  }

  &__textarea {
    width: 100%;
    min-height: 180rpx;
    box-sizing: border-box;
    border: 0;
    border-radius: 20rpx;
    padding: 20rpx;
    font-size: 26rpx;
    line-height: 1.6;
  }

  &__save {
    width: 100%;
    margin-top: 18rpx;
    padding: 24rpx;
  }
}
</style>
