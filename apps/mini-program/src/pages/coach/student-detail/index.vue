<template>
  <view class="page" :style="pageStyle">
    <PageTopBar :title="historicalMode ? '历史顾客档案' : '学员详情'" :fallback-url="historicalMode ? '/pages/coach/historical-customers/index' : '/pages/coach/students/index'" />

    <LoadingSpinner v-if="loading" text="加载中..." />

    <scroll-view v-else-if="student" scroll-y class="page__scroll">
      <view class="page__inner">
        <!-- 学员信息 -->
        <view class="page__hero" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <RemoteImage
            :src="student.avatar"
            mode="aspectFill"
            class="page__avatar"
            fallback="/static/avatar-default.png"
          />
          <view class="page__hero-info">
            <text class="page__name" :style="{ color: tc.textColor }">{{ student.name }}</text>
            <text class="page__phone" :style="{ color: tc.textMutedColor }">{{ student.phone }}</text>
            <view v-if="student.gender || student.birthday" class="page__meta-row">
              <text v-if="student.gender" class="page__meta-tag" :style="{ background: tc.softFillColor, color: tc.primaryColor }">{{ getGenderText(student.gender) }}</text>
              <text v-if="student.birthday" class="page__meta-tag" :style="{ background: tc.softFillColor, color: tc.primaryColor }">{{ formatBirthday(student.birthday) }}</text>
            </view>
          </view>
        </view>

        <view
          v-if="historicalMode || student.editable === false"
          class="page__readonly-notice"
          :style="{ background: tc.softFillColor, color: tc.textSecondaryColor }"
        >
          该顾客已转交，仅支持查看历史档案，不能编辑当前档案或新增跟进。
        </view>

        <!-- 顾客档案 -->
        <view class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <view class="page__section-head">
            <text class="page__section-title" :style="{ color: tc.textColor }">顾客档案</text>
            <text
              v-if="student.editable !== false"
              class="page__section-action"
              :style="{ color: profileEditing ? tc.textMutedColor : tc.primaryTextColor }"
              @tap="toggleProfileEdit"
            >
              {{ profileEditing ? '取消' : '编辑' }}
            </text>
          </view>

          <view v-if="profileEditing" class="page__profile-form">
            <view class="page__form-item" :style="{ background: tc.surfaceLowColor }">
              <text class="page__form-label" :style="{ color: tc.textMutedColor }">上课需求</text>
              <textarea v-model="profileForm.trainingNeeds" class="page__textarea" :style="{ color: tc.textColor }" maxlength="500" auto-height placeholder="填写学员上课需求" />
            </view>
            <view class="page__form-item" :style="{ background: tc.surfaceLowColor }">
              <text class="page__form-label" :style="{ color: tc.textMutedColor }">健身目标</text>
              <textarea v-model="profileForm.fitnessGoal" class="page__textarea" :style="{ color: tc.textColor }" maxlength="500" auto-height placeholder="填写学员健身目标" />
            </view>
            <view class="page__form-item" :style="{ background: tc.surfaceLowColor }">
              <text class="page__form-label" :style="{ color: tc.textMutedColor }">性格</text>
              <input v-model="profileForm.personality" class="page__input" :style="{ color: tc.textColor }" maxlength="255" placeholder="填写学员性格特点" />
            </view>
            <view class="page__form-item" :style="{ background: tc.surfaceLowColor }">
              <text class="page__form-label" :style="{ color: tc.textMutedColor }">运动基础</text>
              <textarea v-model="profileForm.sportBase" class="page__textarea" :style="{ color: tc.textColor }" maxlength="500" auto-height placeholder="填写运动基础" />
            </view>
            <view class="page__form-item" :style="{ background: tc.surfaceLowColor }">
              <text class="page__form-label" :style="{ color: tc.textMutedColor }">伤病禁忌</text>
              <textarea v-model="profileForm.injuryNote" class="page__textarea" :style="{ color: tc.textColor }" maxlength="500" auto-height placeholder="填写伤病、禁忌或注意事项" />
            </view>
            <view class="page__form-item" :style="{ background: tc.surfaceLowColor }">
              <text class="page__form-label" :style="{ color: tc.textMutedColor }">偏好时间</text>
              <input v-model="profileForm.preferredClassTime" class="page__input" :style="{ color: tc.textColor }" maxlength="100" placeholder="如：工作日晚 19:00 后" />
            </view>
            <view class="page__form-item" :style="{ background: tc.surfaceLowColor }">
              <text class="page__form-label" :style="{ color: tc.textMutedColor }">会员标签</text>
              <input v-model="profileForm.memberTags" class="page__input" :style="{ color: tc.textColor }" maxlength="255" placeholder="如：减脂、体态、续卡意向" />
            </view>
            <view class="page__form-item" :style="{ background: tc.surfaceLowColor }">
              <text class="page__form-label" :style="{ color: tc.textMutedColor }">服务备注</text>
              <textarea v-model="profileForm.serviceNote" class="page__textarea" :style="{ color: tc.textColor }" maxlength="500" auto-height placeholder="填写教练服务备注" />
            </view>
            <button class="page__save-button" :style="{ background: tc.primaryColor, color: '#211a13' }" :disabled="profileSaving" @tap="saveProfile">
              {{ profileSaving ? '保存中...' : '保存档案' }}
            </button>
          </view>

          <view v-else class="page__profile-grid">
            <view class="page__profile-item" :style="{ background: tc.surfaceLowColor }">
              <text class="page__profile-label" :style="{ color: tc.textMutedColor }">上课需求</text>
              <text class="page__profile-value" :style="{ color: tc.textColor }">{{ student.trainingNeeds || '未填写' }}</text>
            </view>
            <view class="page__profile-item" :style="{ background: tc.surfaceLowColor }">
              <text class="page__profile-label" :style="{ color: tc.textMutedColor }">健身目标</text>
              <text class="page__profile-value" :style="{ color: tc.textColor }">{{ student.fitnessGoal || '未填写' }}</text>
            </view>
            <view class="page__profile-item" :style="{ background: tc.surfaceLowColor }">
              <text class="page__profile-label" :style="{ color: tc.textMutedColor }">性格</text>
              <text class="page__profile-value" :style="{ color: tc.textColor }">{{ student.personality || '未填写' }}</text>
            </view>
            <view class="page__profile-item" :style="{ background: tc.surfaceLowColor }">
              <text class="page__profile-label" :style="{ color: tc.textMutedColor }">运动基础</text>
              <text class="page__profile-value" :style="{ color: tc.textColor }">{{ student.sportBase || '未填写' }}</text>
            </view>
            <view class="page__profile-item page__profile-item--wide" :style="{ background: tc.surfaceLowColor }">
              <text class="page__profile-label" :style="{ color: tc.textMutedColor }">伤病禁忌</text>
              <text class="page__profile-value" :style="{ color: tc.textColor }">{{ student.injuryNote || '未填写' }}</text>
            </view>
            <view class="page__profile-item page__profile-item--wide" :style="{ background: tc.surfaceLowColor }">
              <text class="page__profile-label" :style="{ color: tc.textMutedColor }">偏好时间</text>
              <text class="page__profile-value" :style="{ color: tc.textColor }">{{ student.preferredClassTime || '未填写' }}</text>
            </view>
            <view class="page__profile-item page__profile-item--wide" :style="{ background: tc.surfaceLowColor }">
              <text class="page__profile-label" :style="{ color: tc.textMutedColor }">会员标签</text>
              <text class="page__profile-value" :style="{ color: tc.textColor }">{{ student.memberTags || '未填写' }}</text>
            </view>
            <view class="page__profile-item page__profile-item--wide" :style="{ background: tc.surfaceLowColor }">
              <text class="page__profile-label" :style="{ color: tc.textMutedColor }">服务备注</text>
              <text class="page__profile-value" :style="{ color: tc.textColor }">{{ student.serviceNote || '暂无备注' }}</text>
            </view>
          </view>
        </view>

        <!-- 快捷操作 -->
        <view class="page__quick-grid">
          <view class="page__quick-item" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }" @tap="quickAction('booking')">
            <view class="page__quick-icon" :style="{ background: tc.softFillColor }"><AppIcon name="calendar" :size="36" :color="tc.primaryColor" /></view>
            <text class="page__quick-text" :style="{ color: tc.textColor }">预约课程</text>
          </view>
          <view class="page__quick-item" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }" @tap="quickAction('message')">
            <view class="page__quick-icon" :style="{ background: tc.softFillColor }"><AppIcon name="chat" :size="36" :color="tc.primaryColor" /></view>
            <text class="page__quick-text" :style="{ color: tc.textColor }">发送消息</text>
          </view>
          <view class="page__quick-item" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }" @tap="quickAction('call')">
            <view class="page__quick-icon" :style="{ background: tc.softFillColor }"><AppIcon name="phone" :size="36" :color="tc.primaryColor" /></view>
            <text class="page__quick-text" :style="{ color: tc.textColor }">打电话</text>
          </view>
        </view>

        <!-- 会员卡 -->
        <view class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <text class="page__section-title" :style="{ color: tc.textColor }">会员卡信息</text>
          <view v-if="student.cards && student.cards.length > 0" class="page__card-list">
            <view v-for="card in student.cards" :key="card.id" class="page__card-item" :style="{ background: tc.surfaceLowColor }">
              <view class="page__card-head">
                <text class="page__card-type" :style="{ color: tc.textColor }">{{ getCardTypeName(card.cardType) }}</text>
                <text class="page__card-status" :style="getCardStatusStyle(card.status)">{{ getCardStatusName(card.status) }}</text>
              </view>
              <text class="page__card-body" :style="{ color: tc.textSecondaryColor }">
                {{ card.cardType === 'TIMES' ? `剩余 ${card.timesRemaining} / ${card.timesTotal} 次` : `有效期至 ${formatDate(card.endDate!)}` }}
              </text>
            </view>
          </view>
          <EmptyState v-else icon="•" title="暂无会员卡" subtitle="学员还没有购买会员卡" />
        </view>

        <!-- 统计数据 -->
        <view class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <text class="page__section-title" :style="{ color: tc.textColor }">统计数据</text>
          <view class="page__stats">
            <view class="page__stat" :style="{ background: tc.surfaceLowColor }">
              <text class="page__stat-value" :style="{ color: tc.primaryColor }">{{ student.totalCourses || 0 }}</text>
              <text class="page__stat-label" :style="{ color: tc.textMutedColor }">总上课</text>
            </view>
            <view class="page__stat" :style="{ background: tc.surfaceLowColor }">
              <text class="page__stat-value" :style="{ color: tc.primaryColor }">¥{{ student.totalAmount || 0 }}</text>
              <text class="page__stat-label" :style="{ color: tc.textMutedColor }">总消费</text>
            </view>
            <view class="page__stat" :style="{ background: tc.surfaceLowColor }">
              <text class="page__stat-value" :style="{ color: tc.primaryColor }">{{ formatLastVisit(student.lastVisitDate) }}</text>
              <text class="page__stat-label" :style="{ color: tc.textMutedColor }">最后到访</text>
            </view>
          </view>
        </view>

        <!-- 训练档案 -->
        <view class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <view class="page__section-head">
            <text class="page__section-title" :style="{ color: tc.textColor }">训练档案</text>
            <text class="page__section-action" :style="{ color: tc.primaryTextColor }" @tap="loadTrainingRecords">刷新</text>
          </view>
          <LoadingSpinner v-if="trainingLoading" text="加载档案中..." />
          <view v-else-if="trainingRecords.length > 0" class="page__record-list">
            <view
              v-for="record in trainingRecords"
              :key="record.id"
              class="page__record-item"
              :style="{ background: tc.surfaceLowColor }"
              @tap="goTrainingRecord(record.id)"
            >
              <RemoteImage
                :src="record.courseCoverImage || record.images?.[0]?.imageUrl"
                mode="aspectFill"
                class="page__record-cover"
                fallback="/static/course-default.png"
              />
              <view class="page__record-body">
                <text class="page__record-name" :style="{ color: tc.textColor }">{{ record.courseName }}</text>
                <text class="page__record-meta" :style="{ color: tc.textMutedColor }">{{ formatDateTime(record.trainedAt) }}</text>
                <text class="page__record-meta" :style="{ color: tc.textMutedColor }">
                  {{ record.imageCount || 0 }} 张图片 · {{ record.coachNote ? '已有教练备注' : '待补充备注' }}
                </text>
              </view>
              <text class="page__record-arrow" :style="{ color: tc.textMutedColor }">›</text>
            </view>
          </view>
          <EmptyState v-else icon="•" title="暂无训练档案" subtitle="核销或完成课程后会生成训练档案" />
        </view>

        <!-- 预约记录 -->
        <view class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <text class="page__section-title" :style="{ color: tc.textColor }">历史预约记录</text>
          <view v-if="student.bookingHistory && student.bookingHistory.length > 0" class="page__booking-list">
            <view v-for="booking in student.bookingHistory" :key="booking.id" class="page__booking-item" :style="{ background: tc.surfaceLowColor }">
              <view class="page__booking-main">
                <text class="page__booking-name" :style="{ color: tc.textColor }">{{ booking.courseName }}</text>
                <text class="page__booking-time" :style="{ color: tc.textMutedColor }">{{ formatDateTime(booking.courseTime) }}</text>
              </view>
              <text class="page__booking-status" :style="getBookingStatusStyle(booking.status)">{{ getBookingStatusText(booking.status) }}</text>
            </view>
          </view>
          <EmptyState v-else icon="•" title="暂无预约记录" subtitle="学员还没有预约过课程" />
        </view>

        <!-- 跟进记录 -->
        <view class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <FollowUpList :followUps="student.followUps || []" :showTitle="true" :showAddButton="student.editable !== false" @add="handleAddFollowUp" />
        </view>
      </view>
    </scroll-view>

    <EmptyState v-else icon="•" title="学员不存在" subtitle="该学员可能已被删除" :showButton="true" buttonText="返回" @click="goBack" />
  </view>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { usePageTheme } from '@/utils/page-theme'
import AppIcon from '@/components/AppIcon.vue'
import EmptyState from '@/components/empty-state.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import PageTopBar from '@/components/page-top-bar.vue'
import RemoteImage from '@/components/remote-image.vue'
import FollowUpList from '@/components/coach/FollowUpList.vue'
import { coachPageGuard } from '@/utils/coach-auth'
import { getStudentDetail, getHistoricalStudentDetail, addFollowUp, updateStudentProfile } from '@/services/coach-service'
import { getCoachTrainingRecords, type TrainingRecordItem } from '@/services/training-record-service'
import { formatDate, formatDateTime } from '@/utils/formatters'
import type { CustomerProfileUpdate, StudentDetail } from '@/types/coach'

const { tc, pageStyle } = usePageTheme()

const studentId = ref(0)
const historicalMode = ref(false)
const loading = ref(false)
const trainingLoading = ref(false)
const student = ref<StudentDetail | null>(null)
const trainingRecords = ref<TrainingRecordItem[]>([])
const profileEditing = ref(false)
const profileSaving = ref(false)
const profileForm = reactive<CustomerProfileUpdate>({
  personality: '',
  trainingNeeds: '',
  fitnessGoal: '',
  sportBase: '',
  injuryNote: '',
  preferredClassTime: '',
  memberTags: '',
  serviceNote: '',
})

const getGenderText = (g: string) => ({ MALE: '男', FEMALE: '女', UNKNOWN: '保密' }[g] || '保密')
const formatBirthday = (b: string) => `${new Date().getFullYear() - new Date(b).getFullYear()} 岁`
const getCardTypeName = (t: string) => ({ TIMES: '次卡', PERIOD: '期限卡' }[t] || t)
const getCardStatusName = (s: string) => ({ ACTIVE: '使用中', INACTIVE: '未激活', EXPIRED: '已过期', EXHAUSTED: '已用完' }[s] || s)

const getCardStatusStyle = (s: string) => {
  if (s === 'ACTIVE') return { background: 'rgba(121, 186, 143, 0.12)', color: '#79ba8f' }
  if (s === 'INACTIVE') return { background: `${tc.value.primaryColor}1F`, color: tc.value.primaryColor }
  return { background: tc.value.softFillColor, color: tc.value.textMutedColor }
}

const formatLastVisit = (date: string) => {
  if (!date) return '暂无'
  const days = Math.floor((Date.now() - new Date(date).getTime()) / 86400000)
  if (days === 0) return '今天'
  if (days === 1) return '昨天'
  if (days < 7) return `${days}天前`
  if (days < 30) return `${Math.floor(days / 7)}周前`
  return formatDate(date)
}

const getBookingStatusText = (s: string) => ({ CONFIRMED: '待上课', COMPLETED: '已完成', CANCELLED: '已取消', CHECKED_IN: '已签到' }[s] || s)

const getBookingStatusStyle = (s: string) => {
  if (s === 'CONFIRMED') return { background: `${tc.value.primaryColor}1F`, color: tc.value.primaryColor }
  if (s === 'COMPLETED' || s === 'CHECKED_IN') return { background: 'rgba(121, 186, 143, 0.12)', color: '#79ba8f' }
  return { background: tc.value.softFillColor, color: tc.value.textMutedColor }
}

const syncProfileForm = (detail: StudentDetail) => {
  profileForm.personality = detail.personality || ''
  profileForm.trainingNeeds = detail.trainingNeeds || ''
  profileForm.fitnessGoal = detail.fitnessGoal || ''
  profileForm.sportBase = detail.sportBase || ''
  profileForm.injuryNote = detail.injuryNote || ''
  profileForm.preferredClassTime = detail.preferredClassTime || ''
  profileForm.memberTags = detail.memberTags || ''
  profileForm.serviceNote = detail.serviceNote || ''
}

const loadStudentDetail = async () => {
  loading.value = true
  try {
    const detail = historicalMode.value
      ? await getHistoricalStudentDetail(studentId.value)
      : await getStudentDetail(studentId.value)
    student.value = detail
    syncProfileForm(detail)
    profileEditing.value = false
    await loadTrainingRecords()
  } catch (error) {
    console.error('加载学员详情失败:', error)
    uni.showToast({ title: '加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

const toggleProfileEdit = () => {
  if (!student.value || student.value.editable === false) return
  if (!profileEditing.value) {
    syncProfileForm(student.value)
    profileEditing.value = true
    return
  }
  profileEditing.value = false
}

const saveProfile = async () => {
  if (!student.value || student.value.editable === false || profileSaving.value) return
  profileSaving.value = true
  try {
    const updated = await updateStudentProfile(studentId.value, { ...profileForm })
    student.value = updated
    syncProfileForm(updated)
    profileEditing.value = false
    uni.showToast({ title: '档案已保存', icon: 'success' })
  } catch (error: any) {
    uni.showToast({ title: error.message || '保存失败', icon: 'none' })
  } finally {
    profileSaving.value = false
  }
}

const loadTrainingRecords = async () => {
  if (!studentId.value) return
  trainingLoading.value = true
  try {
    const result = await getCoachTrainingRecords({ userId: studentId.value, page: 1, pageSize: 5 })
    trainingRecords.value = result.items || []
  } catch (error) {
    console.error('加载训练档案失败:', error)
    trainingRecords.value = []
  } finally {
    trainingLoading.value = false
  }
}

const quickAction = (action: string) => {
  if (action === 'call' && student.value?.phone) {
    uni.makePhoneCall({ phoneNumber: student.value.phone.replace(/\*/g, '0') })
    return
  }
  uni.showToast({ title: '功能开发中', icon: 'none' })
}

const handleAddFollowUp = async (content: string) => {
  if (student.value?.editable === false) {
    uni.showToast({ title: '历史档案仅支持查看', icon: 'none' })
    return
  }
  try {
    const followUp = await addFollowUp(studentId.value, content)
    if (student.value) {
      if (!student.value.followUps) student.value.followUps = []
      student.value.followUps.unshift(followUp)
    }
    uni.showToast({ title: '添加成功', icon: 'success' })
  } catch (error: any) {
    uni.showToast({ title: error.message || '添加失败', icon: 'none' })
  }
}

const goTrainingRecord = (recordId: number) => {
  const readonly = historicalMode.value ? '&readonly=1' : ''
  uni.navigateTo({ url: `/pages/coach/training-record-detail/index?id=${recordId}&studentId=${studentId.value}${readonly}` })
}

const goBack = () => uni.navigateBack()

onLoad((options: any) => {
  historicalMode.value = options.historical === '1' || options.historical === 'true'
  if (options.id) {
    studentId.value = parseInt(options.id)
  } else {
    uni.showToast({ title: '学员 ID 不存在', icon: 'none' })
    setTimeout(() => uni.navigateBack(), 1500)
  }
})

onShow(() => {
  if (!coachPageGuard()) return
  if (studentId.value) loadStudentDetail()
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;

  &__scroll { height: 100vh; }

  &__inner {
    padding: 24rpx 24rpx calc(120rpx + env(safe-area-inset-bottom));
  }

  &__hero {
    display: flex;
    align-items: center;
    gap: 24rpx;
    padding: 28rpx;
    border-radius: 28rpx;
    border: 1rpx solid transparent;
  }

  &__avatar {
    width: 128rpx;
    height: 128rpx;
    border-radius: 50%;
    flex-shrink: 0;
  }

  &__hero-info { flex: 1; }

  &__name {
    display: block;
    font-size: 34rpx;
    font-weight: 900;
  }

  &__phone {
    display: block;
    margin-top: 8rpx;
    font-size: 24rpx;
  }

  &__meta-row {
    margin-top: 12rpx;
    display: flex;
    gap: 10rpx;
  }

  &__meta-tag {
    padding: 6rpx 14rpx;
    border-radius: 999rpx;
    font-size: 20rpx;
  }

  &__readonly-notice {
    margin-top: 22rpx;
    padding: 18rpx 22rpx;
    border-radius: 20rpx;
    font-size: 23rpx;
    line-height: 1.5;
  }

  &__profile-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 14rpx;
  }

  &__profile-item {
    padding: 18rpx;
    border-radius: 18rpx;

    &--wide {
      grid-column: 1 / -1;
    }
  }

  &__profile-label {
    display: block;
    font-size: 22rpx;
    margin-bottom: 8rpx;
  }

  &__profile-value {
    display: block;
    font-size: 26rpx;
    line-height: 1.5;
    word-break: break-all;
  }

  &__profile-form {
    display: flex;
    flex-direction: column;
    gap: 14rpx;
  }

  &__form-item {
    padding: 18rpx;
    border-radius: 18rpx;
  }

  &__form-label {
    display: block;
    margin-bottom: 10rpx;
    font-size: 22rpx;
  }

  &__input,
  &__textarea {
    width: 100%;
    min-height: 48rpx;
    font-size: 26rpx;
    line-height: 1.5;
  }

  &__textarea {
    min-height: 96rpx;
  }

  &__save-button {
    width: 100%;
    margin-top: 4rpx;
    border-radius: 18rpx;
    font-size: 26rpx;
    font-weight: 800;
  }

  &__quick-grid {
    margin-top: 22rpx;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 14rpx;
  }

  &__quick-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12rpx;
    padding: 26rpx 16rpx;
    border-radius: 24rpx;
    border: 1rpx solid transparent;
  }

  &__quick-icon {
    width: 64rpx;
    height: 64rpx;
    border-radius: 18rpx;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__quick-text {
    font-size: 22rpx;
  }

  &__section {
    margin-top: 22rpx;
    padding: 24rpx;
    border-radius: 28rpx;
    border: 1rpx solid transparent;
  }

  &__section-title {
    display: block;
    font-size: 28rpx;
    font-weight: 800;
  }

  &__section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 18rpx;
  }

  &__section > &__section-title {
    margin-bottom: 18rpx;
  }

  &__section-action {
    font-size: 24rpx;
    font-weight: 700;
  }

  &__card-list, &__booking-list {
    display: flex;
    flex-direction: column;
    gap: 14rpx;
  }

  &__record-list {
    display: flex;
    flex-direction: column;
    gap: 14rpx;
  }

  &__record-item {
    display: flex;
    align-items: center;
    gap: 18rpx;
    padding: 18rpx;
    border-radius: 20rpx;
  }

  &__record-cover {
    width: 112rpx;
    height: 84rpx;
    border-radius: 16rpx;
    flex-shrink: 0;
  }

  &__record-body {
    flex: 1;
    min-width: 0;
  }

  &__record-name {
    display: block;
    font-size: 26rpx;
    font-weight: 800;
  }

  &__record-meta {
    display: block;
    margin-top: 6rpx;
    font-size: 22rpx;
  }

  &__record-arrow {
    font-size: 34rpx;
    flex-shrink: 0;
  }

  &__card-item, &__booking-item {
    padding: 20rpx;
    border-radius: 20rpx;
  }

  &__card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10rpx;
  }

  &__card-type {
    font-size: 26rpx;
    font-weight: 700;
  }

  &__card-status {
    padding: 6rpx 14rpx;
    border-radius: 999rpx;
    font-size: 20rpx;
  }

  &__card-body {
    font-size: 24rpx;
  }

  &__stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 14rpx;
  }

  &__stat {
    text-align: center;
    padding: 20rpx;
    border-radius: 20rpx;
  }

  &__stat-value {
    display: block;
    font-size: 32rpx;
    font-weight: 900;
  }

  &__stat-label {
    display: block;
    margin-top: 8rpx;
    font-size: 22rpx;
  }

  &__booking-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16rpx;
  }

  &__booking-main { flex: 1; }

  &__booking-name {
    display: block;
    font-size: 26rpx;
    font-weight: 700;
  }

  &__booking-time {
    display: block;
    margin-top: 6rpx;
    font-size: 22rpx;
  }

  &__booking-status {
    padding: 6rpx 14rpx;
    border-radius: 999rpx;
    font-size: 20rpx;
  }
}
</style>
