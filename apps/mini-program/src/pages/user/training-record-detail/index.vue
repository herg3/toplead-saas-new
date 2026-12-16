<template>
  <view class="detail-page">
    <scroll-view scroll-y class="detail-page__scroll">
      <view class="detail-page__inner">
        <view class="detail-title">
          <view class="detail-title__back" @tap="goBack">
            <AppIcon name="back" :size="28" color="#302414" />
          </view>
          <text class="detail-title__brand">TRAINING DETAIL</text>
        </view>

        <LoadingSpinner v-if="loading" text="正在加载档案..." />

        <template v-else>
          <view class="hero-card">
            <image
              v-if="heroImage"
              class="hero-card__image"
              :src="heroImage"
              mode="aspectFill"
              @tap="previewImage(heroImage)"
            />
            <view v-else class="hero-card__placeholder">
              <text>{{ record?.courseName?.charAt(0) || '训' }}</text>
            </view>
            <text class="hero-card__status">{{ record?.memberNote ? '已同步' : '待记录' }}</text>
            <view class="hero-card__upload" @tap="chooseTrainingImage">
              <AppIcon name="camera" :size="24" color="#ffffff" />
              <text>{{ uploading ? '上传中' : '更换训练图片' }}</text>
            </view>
          </view>

          <view class="metrics">
            <view class="metric-card">
              <text class="metric-card__label">训练时长 DURATION</text>
              <view class="metric-card__main">
                <text class="metric-card__number">{{ durationText }}</text>
                <text class="metric-card__unit">MIN</text>
              </view>
            </view>
            <view class="metric-card">
              <text class="metric-card__label">强度 INTENSITY</text>
              <view class="metric-card__bolts">
                <text>⚡</text>
                <text>⚡</text>
                <text>⚡</text>
                <text class="metric-card__bolt-muted">⚡</text>
              </view>
            </view>
          </view>

          <view v-if="record?.coachNote" class="coach-note">
            <view class="coach-note__head">
              <text class="coach-note__title">教练反馈 COACH NOTE</text>
              <text class="coach-note__badge">只读</text>
            </view>
            <text class="coach-note__content">{{ record.coachNote }}</text>
          </view>

          <view class="section-head">
            <text class="section-head__title">训练感悟 REFLECTION</text>
            <text class="section-head__date">{{ trainedDateText }}</text>
          </view>

          <view class="note-card">
            <textarea
              v-model="noteDraft"
              class="note-card__textarea"
              placeholder="记录今天的训练感受、动作要点和身体反馈..."
              :maxlength="800"
              auto-height
            />
            <view class="note-card__tags">
              <text># {{ record?.courseName || 'TRAINING' }}</text>
              <text v-if="record?.coachName"># {{ record.coachName }}</text>
              <text v-if="record?.location"># {{ record.location }}</text>
            </view>
            <button class="note-card__save" :disabled="saving" @tap="saveNote">
              {{ saving ? '保存中...' : '保存感悟' }}
            </button>
          </view>

          <view v-if="galleryImages.length > 1" class="gallery">
            <text class="gallery__title">训练图片</text>
            <scroll-view scroll-x class="gallery__scroll">
              <view class="gallery__row">
                <image
                  v-for="image in galleryImages"
                  :key="image"
                  class="gallery__item"
                  :src="image"
                  mode="aspectFill"
                  @tap="previewImage(image)"
                />
              </view>
            </scroll-view>
          </view>
        </template>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import AppIcon from '@/components/AppIcon.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import {
  addMyTrainingRecordImage,
  getMyTrainingRecordDetail,
  type TrainingRecordItem,
  updateMyTrainingRecordNote,
} from '@/services/training-record-service'
import { uploadTrainingImage } from '@/services/upload-service'

const loading = ref(false)
const saving = ref(false)
const uploading = ref(false)
const recordId = ref(0)
const record = ref<TrainingRecordItem | null>(null)
const noteDraft = ref('')

const galleryImages = computed(() => {
  const images = (record.value?.images || []).map((item) => item.imageUrl).filter(Boolean)
  if (!images.length && record.value?.courseCoverImage) return [record.value.courseCoverImage]
  return images
})

const heroImage = computed(() => galleryImages.value[0] || record.value?.courseCoverImage || '')

const trainedDateText = computed(() => {
  const value = record.value?.trainedAt
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}.${month}.${day}`
})

const durationText = computed(() => {
  const minutes = Number((record.value as any)?.duration || 0)
  return minutes > 0 ? String(minutes) : '120'
})

const loadRecord = async () => {
  if (!recordId.value) return
  loading.value = true
  try {
    const data = await getMyTrainingRecordDetail(recordId.value)
    record.value = data
    noteDraft.value = data.memberNote || ''
  } catch (error) {
    console.error('loadTrainingRecordDetail failed', error)
    uni.showToast({ title: '加载档案失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

const saveNote = async () => {
  if (!recordId.value || saving.value) return
  saving.value = true
  try {
    const data = await updateMyTrainingRecordNote(recordId.value, noteDraft.value)
    record.value = data
    noteDraft.value = data.memberNote || ''
    uni.showToast({ title: '已保存', icon: 'success' })
  } catch (error) {
    console.error('saveTrainingRecordNote failed', error)
    uni.showToast({ title: '保存失败', icon: 'none' })
  } finally {
    saving.value = false
  }
}

const chooseTrainingImage = () => {
  if (uploading.value || !recordId.value) return
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success: async (res) => {
      uploading.value = true
      uni.showLoading({ title: '上传中...', mask: true })
      try {
        const rawUrl = await uploadTrainingImage(res.tempFilePaths[0])
        const data = await addMyTrainingRecordImage(recordId.value, rawUrl)
        record.value = data
        uni.showToast({ title: '上传成功', icon: 'success' })
      } catch (error) {
        console.error('uploadTrainingImage failed', error)
        uni.showToast({ title: '上传失败', icon: 'none' })
      } finally {
        uni.hideLoading()
        uploading.value = false
      }
    },
  })
}

const previewImage = (current: string) => {
  const urls = galleryImages.value.length ? galleryImages.value : [current]
  uni.previewImage({ current, urls })
}

const goBack = () => {
  uni.navigateBack({
    fail: () => uni.navigateTo({ url: '/pages/user/training-record/index' }),
  })
}

onLoad((query) => {
  recordId.value = Number(query?.id || 0)
  loadRecord()
})
</script>

<style lang="scss" scoped>
.detail-page {
  min-height: 100vh;
  background:
    radial-gradient(circle at 80% 4%, rgba(255, 246, 229, 0.9), transparent 24%),
    linear-gradient(180deg, #efe2c8 0%, #f6ead4 52%, #f4e5c9 100%);
}

.detail-page__scroll {
  height: 100vh;
}

.detail-page__inner {
  padding: calc(96rpx + env(safe-area-inset-top)) 24rpx calc(130rpx + env(safe-area-inset-bottom));
}

.detail-title {
  margin-bottom: 24rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.detail-title__back {
  width: 56rpx;
  height: 56rpx;
  border-radius: 50%;
  background: rgba(255, 252, 244, 0.76);
  display: flex;
  align-items: center;
  justify-content: center;
}

.detail-title__brand {
  flex: 1;
  text-align: center;
  color: rgba(92, 72, 39, 0.58);
  font-size: 20rpx;
  font-weight: 1000;
  letter-spacing: 3rpx;
  transform: translateX(-28rpx);
}

.hero-card {
  position: relative;
  height: 592rpx;
  overflow: hidden;
  border-radius: 26rpx;
  background: #2d2418;
  box-shadow: 0 24rpx 50rpx rgba(63, 43, 18, 0.2);
}

.hero-card__image,
.hero-card__placeholder {
  width: 100%;
  height: 100%;
}

.hero-card__placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(145deg, #3b2c18, #b48f5a);

  text {
    color: rgba(255, 238, 204, 0.68);
    font-size: 110rpx;
    font-weight: 1000;
  }
}

.hero-card__status {
  position: absolute;
  top: 26rpx;
  right: 24rpx;
  padding: 12rpx 20rpx;
  border-radius: 999rpx;
  background: rgba(239, 208, 154, 0.92);
  color: #322411;
  font-size: 22rpx;
  font-weight: 900;
}

.hero-card__upload {
  position: absolute;
  left: 30rpx;
  bottom: 30rpx;
  display: flex;
  align-items: center;
  gap: 10rpx;

  text {
    color: #fff9ef;
    font-size: 23rpx;
    font-weight: 900;
  }
}

.metrics {
  margin-top: 26rpx;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24rpx;
}

.metric-card {
  min-height: 118rpx;
  padding: 24rpx 26rpx;
  border-radius: 28rpx;
  background: rgba(255, 252, 245, 0.95);
}

.metric-card__label {
  display: block;
  color: rgba(50, 36, 17, 0.36);
  font-size: 17rpx;
  font-weight: 1000;
  letter-spacing: 2rpx;
}

.metric-card__main {
  margin-top: 10rpx;
  display: flex;
  align-items: baseline;
  gap: 14rpx;
}

.metric-card__number {
  color: #2f2111;
  font-size: 46rpx;
  font-weight: 1000;
}

.metric-card__unit {
  color: rgba(47, 33, 17, 0.52);
  font-size: 21rpx;
  font-weight: 900;
}

.metric-card__bolts {
  margin-top: 18rpx;
  display: flex;
  gap: 8rpx;

  text {
    color: #c2934f;
    font-size: 28rpx;
  }
}

.metric-card__bolt-muted {
  opacity: 0.35;
}

.coach-note {
  margin-top: 26rpx;
  padding: 30rpx 32rpx;
  border-radius: 30rpx;
  background: rgba(46, 31, 15, 0.92);
  box-shadow: 0 20rpx 42rpx rgba(48, 34, 18, 0.16);
}

.coach-note__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
}

.coach-note__title {
  color: #f8dfae;
  font-size: 24rpx;
  font-weight: 1000;
  letter-spacing: 1rpx;
}

.coach-note__badge {
  flex-shrink: 0;
  padding: 8rpx 16rpx;
  border-radius: 999rpx;
  background: rgba(248, 223, 174, 0.14);
  color: rgba(255, 248, 235, 0.74);
  font-size: 20rpx;
  font-weight: 900;
}

.coach-note__content {
  display: block;
  margin-top: 18rpx;
  color: rgba(255, 248, 235, 0.92);
  font-size: 27rpx;
  font-weight: 700;
  line-height: 1.7;
  white-space: pre-wrap;
}

.section-head {
  margin-top: 32rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.section-head__title {
  color: #20170b;
  font-size: 27rpx;
  font-weight: 1000;
}

.section-head__date {
  color: rgba(32, 23, 11, 0.68);
  font-size: 23rpx;
  font-family: monospace;
  letter-spacing: 4rpx;
}

.note-card {
  margin-top: 22rpx;
  min-height: 332rpx;
  padding: 32rpx 34rpx;
  border-radius: 34rpx;
  background: rgba(255, 252, 246, 0.94);
}

.note-card__textarea {
  width: 100%;
  min-height: 190rpx;
  color: rgba(46, 34, 18, 0.78);
  font-size: 28rpx;
  font-weight: 700;
  line-height: 1.65;
}

.note-card__tags {
  margin-top: 22rpx;
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;

  text {
    padding: 8rpx 14rpx;
    border-radius: 999rpx;
    background: #f4eadb;
    color: #7c6444;
    font-size: 19rpx;
    font-weight: 900;
  }
}

.note-card__save {
  margin: 26rpx 0 0;
  height: 72rpx;
  border-radius: 999rpx;
  background: #2c1f10;
  color: #f5d59c;
  font-size: 25rpx;
  font-weight: 900;
  line-height: 72rpx;
}

.gallery {
  margin-top: 28rpx;
}

.gallery__title {
  display: block;
  margin-bottom: 14rpx;
  color: #20170b;
  font-size: 27rpx;
  font-weight: 1000;
}

.gallery__scroll {
  width: 100%;
  white-space: nowrap;
}

.gallery__row {
  display: inline-flex;
  gap: 16rpx;
}

.gallery__item {
  width: 156rpx;
  height: 156rpx;
  border-radius: 22rpx;
  background: #e9d8ba;
}
</style>
