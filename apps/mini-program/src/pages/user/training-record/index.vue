<template>
  <view class="archive-page">
    <scroll-view scroll-y class="archive-page__scroll">
      <view class="archive-page__inner">
        <view class="archive-title">
          <view class="archive-title__back" @tap="goBack">
            <AppIcon name="back" :size="28" color="#302414" />
          </view>
          <view>
            <text class="archive-title__label">TRAINING ARCHIVE</text>
            <text class="archive-title__main">我的档案</text>
          </view>
        </view>

        <view class="effort-card">
          <view>
            <text class="effort-card__label">TOTAL EFFORT</text>
            <text class="effort-card__number">{{ totalRecords }}</text>
            <text class="effort-card__desc">本月已累计训练次数</text>
          </view>
          <view class="effort-card__mark">
            <text></text>
            <text></text>
            <text></text>
          </view>
        </view>

        <view class="archive-head">
          <text class="archive-head__title">历史记录</text>
          <view class="archive-head__filter">
            <text>筛选</text>
            <AppIcon name="filter" :size="22" color="#7e6845" />
          </view>
        </view>

        <LoadingSpinner v-if="loading" text="正在加载档案..." />

        <EmptyState
          v-else-if="records.length === 0"
          icon="○"
          title="暂无训练档案"
          subtitle="完成课程签到后，训练档案会自动同步到这里。"
        />

        <view v-else class="record-list">
          <view
            v-for="item in records"
            :key="item.id"
            class="record-card"
            @tap="goDetail(item.id)"
          >
            <view class="record-card__top">
              <view class="record-card__icon">
                <AppIcon :name="item.icon" :size="34" color="#2c2110" />
              </view>
              <view class="record-card__title-wrap">
                <text class="record-card__title">{{ item.name }}</text>
                <text class="record-card__time">{{ item.timeText }} · {{ item.durationText }}</text>
              </view>
              <text class="record-card__badge">{{ item.badgeText }}</text>
            </view>

            <view v-if="item.coverImage" class="record-card__body record-card__body--with-image">
              <image class="record-card__image" :src="item.coverImage" mode="aspectFill" />
              <text class="record-card__note record-card__note--side">{{ item.notePreview }}</text>
            </view>
            <text v-else class="record-card__note">{{ item.notePreview }}</text>
          </view>
        </view>
      </view>
    </scroll-view>

    <view v-if="manualVisible" class="manual-mask" @tap="closeManual">
      <view class="manual-sheet" @tap.stop>
        <text class="manual-sheet__title">新增训练档案</text>
        <input v-model="manualForm.courseName" class="manual-sheet__input" placeholder="训练主题，例如巴西柔术基础" />
        <input v-model="manualForm.trainedAt" class="manual-sheet__input" placeholder="训练日期，例如 2026-05-20" />
        <input v-model="manualForm.location" class="manual-sheet__input" placeholder="训练地点，可选" />
        <textarea
          v-model="manualForm.memberNote"
          class="manual-sheet__textarea"
          placeholder="记录训练内容、动作要点或身体反馈"
          :maxlength="800"
        />
        <view class="manual-sheet__actions">
          <button class="manual-sheet__button manual-sheet__button--ghost" @tap="closeManual">取消</button>
          <button class="manual-sheet__button" :disabled="creatingManual" @tap="submitManual">
            {{ creatingManual ? '保存中...' : '保存档案' }}
          </button>
        </view>
      </view>
    </view>

    <view class="archive-fab" @tap="openManual">
      <text>+</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onShareAppMessage, onShareTimeline, onShow } from '@dcloudio/uni-app'
import AppIcon from '@/components/AppIcon.vue'
import EmptyState from '@/components/empty-state.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import { useThemeStore } from '@/store/theme'
import {
  createMyTrainingRecord,
  getMyTrainingRecords,
  type TrainingRecordItem as TrainingRecordApiItem,
} from '@/services/training-record-service'
import {
  applySharedTenant,
  buildSharePath,
  buildTenantShareQuery,
  buildTimelineQuery,
  enableShareMenu,
} from '@/utils/share'

interface ArchiveRecord {
  id: number
  name: string
  timeText: string
  durationText: string
  badgeText: string
  notePreview: string
  coverImage: string
  icon: string
}

const loading = ref(false)
const creatingManual = ref(false)
const manualVisible = ref(false)
const records = ref<ArchiveRecord[]>([])
const totalRecords = computed(() => records.value.length)
const manualForm = ref({
  courseName: '',
  trainedAt: '',
  location: '',
  memberNote: '',
})
const themeStore = useThemeStore()
const storeName = computed(() => themeStore.themeConfig.storeNameDisplay || themeStore.themeConfig.storeName || 'TOPLEAD')

const formatDate = (value?: string) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}.${month}.${day}`
}

const normalizeRecord = (item: TrainingRecordApiItem, index: number): ArchiveRecord => {
  const note = item.memberNote || item.coachNote || '完成了一次扎实训练，继续记录你的状态、感受和动作变化。'
  return {
    id: item.id,
    name: item.courseName || '训练课程',
    timeText: formatDate(item.trainedAt),
    durationText: item.imageCount > 0 ? `${item.imageCount} 张图片` : '训练档案',
    badgeText: item.memberNote ? '有笔记' : '待补充',
    notePreview: note.length > 58 ? `${note.slice(0, 58)}...` : note,
    coverImage: item.courseCoverImage,
    icon: index % 3 === 0 ? 'personal-training' : index % 3 === 1 ? 'courses' : 'group-class',
  }
}

const loadRecords = async () => {
  loading.value = true
  try {
    const data = await getMyTrainingRecords({ page: 1, pageSize: 50 })
    records.value = data.items.map(normalizeRecord)
  } catch (error) {
    console.error('loadTrainingArchive failed', error)
    records.value = []
  } finally {
    loading.value = false
  }
}

const goDetail = (id: number) => {
  uni.navigateTo({ url: `/pages/user/training-record-detail/index?id=${id}` })
}

const goBack = () => {
  uni.navigateBack({
    fail: () => uni.switchTab({ url: '/pages/user/profile/index' }),
  })
}

const openManual = () => {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  manualForm.value = {
    courseName: '',
    trainedAt: `${now.getFullYear()}-${month}-${day}`,
    location: '',
    memberNote: '',
  }
  manualVisible.value = true
}

const closeManual = () => {
  if (creatingManual.value) return
  manualVisible.value = false
}

const submitManual = async () => {
  const form = manualForm.value
  if (!form.courseName.trim()) {
    uni.showToast({ title: '请填写训练主题', icon: 'none' })
    return
  }
  const trainedAt = new Date(form.trainedAt)
  if (Number.isNaN(trainedAt.getTime())) {
    uni.showToast({ title: '请填写有效训练日期', icon: 'none' })
    return
  }
  creatingManual.value = true
  try {
    const record = await createMyTrainingRecord({
      courseName: form.courseName.trim(),
      trainedAt: trainedAt.toISOString(),
      location: form.location.trim() || undefined,
      memberNote: form.memberNote.trim() || undefined,
    })
    manualVisible.value = false
    await loadRecords()
    uni.navigateTo({ url: `/pages/user/training-record-detail/index?id=${record.id}` })
  } catch (error: any) {
    console.error('createManualTrainingRecord failed', error)
    uni.showToast({ title: error?.message || '新增档案失败', icon: 'none' })
  } finally {
    creatingManual.value = false
  }
}

onLoad((options) => {
  applySharedTenant(options)
  enableShareMenu()
  loadRecords()
})
onShow(loadRecords)

onShareAppMessage(() => ({
  title: `${storeName.value} · 我的训练档案`,
  path: buildSharePath('/pages/user/training-record/index', buildTenantShareQuery()),
}))

onShareTimeline(() => ({
  title: `${storeName.value} · 我的训练档案`,
  query: buildTimelineQuery(),
}))
</script>

<style lang="scss" scoped>
.archive-page {
  min-height: 100vh;
  background:
    radial-gradient(circle at 16% 8%, rgba(255, 248, 232, 0.96), transparent 30%),
    linear-gradient(180deg, #f4ead7 0%, #f7efd9 48%, #f5e7cc 100%);
}

.archive-page__scroll {
  height: 100vh;
}

.archive-page__inner {
  padding: calc(96rpx + env(safe-area-inset-top)) 28rpx calc(150rpx + env(safe-area-inset-bottom));
}

.archive-title {
  margin-bottom: 28rpx;
  display: flex;
  align-items: center;
  gap: 20rpx;
}

.archive-title__back {
  width: 56rpx;
  height: 56rpx;
  border-radius: 50%;
  background: rgba(255, 252, 244, 0.76);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.archive-title__label {
  display: block;
  color: rgba(92, 72, 39, 0.52);
  font-size: 17rpx;
  font-weight: 1000;
  letter-spacing: 2rpx;
}

.archive-title__main {
  display: block;
  margin-top: 6rpx;
  color: #20170d;
  font-size: 38rpx;
  font-weight: 1000;
  line-height: 1;
}

.effort-card {
  min-height: 238rpx;
  padding: 34rpx 38rpx;
  border-radius: 42rpx;
  background: #281d0e;
  display: flex;
  justify-content: space-between;
  box-shadow: 0 20rpx 44rpx rgba(63, 43, 18, 0.18);
}

.effort-card__label {
  display: block;
  color: rgba(221, 190, 136, 0.6);
  font-size: 18rpx;
  font-weight: 900;
  letter-spacing: 2rpx;
}

.effort-card__number {
  display: block;
  margin-top: 12rpx;
  color: #f3d29d;
  font-size: 58rpx;
  font-weight: 1000;
  line-height: 1;
}

.effort-card__desc {
  display: block;
  margin-top: 28rpx;
  color: #ffd895;
  font-size: 26rpx;
  font-weight: 900;
}

.effort-card__mark {
  align-self: flex-end;
  display: flex;
  gap: 8rpx;
  align-items: flex-end;

  text {
    width: 7rpx;
    height: 28rpx;
    border-radius: 999rpx;
    background: rgba(244, 203, 132, 0.48);
  }

  text:nth-child(2) {
    height: 42rpx;
  }
}

.archive-head {
  margin: 28rpx 2rpx 20rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.archive-head__title {
  color: #20170d;
  font-size: 30rpx;
  font-weight: 900;
}

.archive-head__filter {
  min-width: 82rpx;
  height: 44rpx;
  padding: 0 18rpx;
  border-radius: 999rpx;
  background: rgba(255, 252, 244, 0.92);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  color: #4b371f;
  font-size: 20rpx;
  font-weight: 900;
}

.record-list {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.record-card {
  padding: 28rpx;
  border-radius: 38rpx;
  background: rgba(255, 252, 246, 0.94);
  box-shadow: 0 16rpx 34rpx rgba(89, 62, 23, 0.08);
}

.record-card__top {
  display: flex;
  align-items: center;
  gap: 18rpx;
}

.record-card__icon {
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  background: #efe2c8;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.record-card__title-wrap {
  min-width: 0;
  flex: 1;
}

.record-card__title {
  display: block;
  color: #2f2417;
  font-size: 28rpx;
  font-weight: 1000;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.record-card__time {
  display: block;
  margin-top: 6rpx;
  color: rgba(47, 36, 23, 0.45);
  font-size: 21rpx;
  font-weight: 700;
}

.record-card__badge {
  padding: 8rpx 16rpx;
  border-radius: 999rpx;
  background: #fff1de;
  color: #e18439;
  font-size: 19rpx;
  font-weight: 900;
  white-space: nowrap;
}

.record-card__body {
  margin-top: 22rpx;
}

.record-card__body--with-image {
  display: grid;
  grid-template-columns: 190rpx 1fr;
  gap: 22rpx;
  align-items: stretch;
}

.record-card__image {
  width: 190rpx;
  height: 150rpx;
  border-radius: 8rpx;
  background: #ead9bb;
}

.record-card__note {
  display: block;
  margin-top: 24rpx;
  color: rgba(51, 39, 24, 0.72);
  font-size: 27rpx;
  font-weight: 700;
  line-height: 1.68;
}

.record-card__note--side {
  margin-top: 0;
  max-height: 150rpx;
  overflow: hidden;
}

.manual-mask {
  position: fixed;
  inset: 0;
  z-index: 120;
  background: rgba(32, 23, 11, 0.44);
  display: flex;
  align-items: flex-end;
}

.manual-sheet {
  width: 100%;
  padding: 34rpx 30rpx calc(34rpx + env(safe-area-inset-bottom));
  border-radius: 36rpx 36rpx 0 0;
  background: #fffaf0;
  box-shadow: 0 -20rpx 42rpx rgba(43, 29, 12, 0.18);
}

.manual-sheet__title {
  display: block;
  margin-bottom: 24rpx;
  color: #20170d;
  font-size: 32rpx;
  font-weight: 1000;
}

.manual-sheet__input,
.manual-sheet__textarea {
  width: 100%;
  box-sizing: border-box;
  margin-top: 18rpx;
  border-radius: 22rpx;
  background: #f4ead7;
  color: #2f2417;
  font-size: 26rpx;
  font-weight: 700;
}

.manual-sheet__input {
  height: 76rpx;
  padding: 0 24rpx;
}

.manual-sheet__textarea {
  min-height: 170rpx;
  padding: 22rpx 24rpx;
  line-height: 1.55;
}

.manual-sheet__actions {
  margin-top: 24rpx;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18rpx;
}

.manual-sheet__button {
  margin: 0;
  height: 76rpx;
  border-radius: 999rpx;
  background: #2b1d0c;
  color: #f8d99d;
  font-size: 25rpx;
  font-weight: 900;
  line-height: 76rpx;
}

.manual-sheet__button--ghost {
  background: #eadcc4;
  color: #4b371f;
}

.archive-fab {
  position: fixed;
  right: 34rpx;
  bottom: calc(42rpx + env(safe-area-inset-bottom));
  z-index: 90;
  width: 78rpx;
  height: 78rpx;
  border-radius: 50%;
  background: #2b1d0c;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 16rpx 28rpx rgba(36, 23, 8, 0.28);

  text {
    color: #f8d99d;
    font-size: 42rpx;
    line-height: 1;
  }
}
</style>
