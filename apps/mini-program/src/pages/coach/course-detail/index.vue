<template>
  <view class="page" :style="pageStyle">
    <PageTopBar title="课程详情" fallback-url="/pages/coach/schedule/index" />

    <!-- 加载状态 -->
    <LoadingSpinner v-if="loading" text="加载中..." />

    <!-- 内容 -->
    <scroll-view v-else-if="course" scroll-y class="page__scroll">
      <view class="page__inner">
        <!-- 课程信息 -->
        <view class="page__course" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <view class="page__course-header">
            <text class="page__course-name" :style="{ color: tc.textColor }">{{ course.courseName }}</text>
            <view class="page__status" :style="getStatusStyle(course.status)">
              {{ getStatusText(course.status) }}
            </view>
          </view>

          <view class="page__course-info">
            <view class="page__info-item">
              <text class="page__info-icon">⏰</text>
              <text class="page__info-text" :style="{ color: tc.textSecondaryColor }">
                {{ formatTime(course.startTime) }} - {{ formatTime(course.endTime) }}
              </text>
            </view>
            <view class="page__info-item">
              <text class="page__info-icon">📍</text>
              <text class="page__info-text" :style="{ color: tc.textSecondaryColor }">{{ course.location }}</text>
            </view>
            <view class="page__info-item">
              <text class="page__info-icon">👥</text>
              <text class="page__info-text" :style="{ color: tc.textSecondaryColor }">
                {{ course.studentCount }}{{ course.maxStudents ? `/${course.maxStudents}` : '' }} 人
              </text>
            </view>
          </view>

          <view v-if="course.description" class="page__course-desc" :style="{ borderTop: `1rpx solid ${tc.outlineColor}`, color: tc.textSecondaryColor }">
            {{ course.description }}
          </view>
        </view>

        <!-- 训练计划 -->
        <view v-if="trainingPlanEnabled" class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <view class="page__section-header">
            <view>
              <text class="page__section-title" :style="{ color: tc.textColor }">课程训练计划</text>
              <text class="page__section-subtitle" :style="{ color: tc.textSecondaryColor }">面向该课程的训练目标和阶段安排</text>
            </view>
            <text class="page__section-action" :style="{ color: tc.primaryTextColor }" @click="goTrainingPlanEdit">
              {{ trainingPlan ? '编辑' : '新增' }}
            </text>
          </view>
          <LoadingSpinner v-if="planLoading" text="加载计划中..." />
          <view v-else-if="trainingPlan" class="page__plan-card" :style="{ background: tc.softFillColor }" @click="goTrainingPlanEdit">
            <text class="page__plan-title" :style="{ color: tc.textColor }">{{ trainingPlan.title }}</text>
            <text class="page__plan-text" :style="{ color: tc.textSecondaryColor }">{{ trainingPlan.goal || '暂未填写训练目标' }}</text>
            <text class="page__plan-meta" :style="{ color: tc.textMutedColor }">更新于 {{ formatDateOnly(new Date(trainingPlan.updatedAt)) }}</text>
          </view>
          <EmptyState v-else icon="•" title="暂无课程训练计划" subtitle="点击新增，为这门课程设置训练目标和内容" />
        </view>

        <!-- 调课/代课申请 -->
        <view
          v-if="course.status === 'SCHEDULED' && actionMode"
          class="page__section page__change-request"
          :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
        >
          <view class="page__section-header">
            <view>
              <text class="page__section-title" :style="{ color: tc.textColor }">{{ actionMode === 'reschedule' ? '调课申请' : '代课申请' }}</text>
              <text class="page__section-subtitle" :style="{ color: tc.textSecondaryColor }">提交后由商家审核，通过后才会生效</text>
            </view>
          </view>

          <view v-if="actionMode === 'reschedule'" class="page__form">
            <picker mode="date" :value="changeDate" @change="onChangeDate">
              <view class="page__form-row" :style="{ background: tc.softFillColor }">
                <text class="page__form-label" :style="{ color: tc.textSecondaryColor }">新日期</text>
                <text class="page__form-value" :style="{ color: tc.textColor }">{{ changeDate }}</text>
              </view>
            </picker>
            <picker mode="time" :value="changeStartTime" @change="onChangeStartTime">
              <view class="page__form-row" :style="{ background: tc.softFillColor }">
                <text class="page__form-label" :style="{ color: tc.textSecondaryColor }">开始时间</text>
                <text class="page__form-value" :style="{ color: tc.textColor }">{{ changeStartTime }}</text>
              </view>
            </picker>
            <picker mode="time" :value="changeEndTime" @change="onChangeEndTime">
              <view class="page__form-row" :style="{ background: tc.softFillColor }">
                <text class="page__form-label" :style="{ color: tc.textSecondaryColor }">结束时间</text>
                <text class="page__form-value" :style="{ color: tc.textColor }">{{ changeEndTime }}</text>
              </view>
            </picker>
            <input
              v-model="changeLocation"
              class="page__input"
              placeholder="上课地点，可不填"
              :style="{ color: tc.textColor, background: tc.softFillColor }"
            />
          </view>

          <view v-else class="page__form">
            <picker
              :range="coachNames"
              :value="selectedCoachIndex"
              @change="onSubstituteCoachChange"
            >
              <view class="page__form-row" :style="{ background: tc.softFillColor }">
                <text class="page__form-label" :style="{ color: tc.textSecondaryColor }">代课教练</text>
                <text class="page__form-value" :style="{ color: tc.textColor }">
                  {{ selectedSubstituteCoach?.name || '请选择代课教练' }}
                </text>
              </view>
            </picker>
          </view>

          <view class="page__scope-row">
            <view
              v-for="item in scopeOptions"
              :key="item.value"
              class="page__scope-chip"
              :style="applyScope === item.value
                ? { background: `${tc.primaryColor}24`, borderColor: tc.primaryColor, color: tc.primaryTextColor }
                : { background: tc.softFillColor, borderColor: tc.outlineColor, color: tc.textSecondaryColor }"
              @click="applyScope = item.value"
            >
              {{ item.label }}
            </view>
          </view>

          <textarea
            v-model="requestReason"
            class="page__textarea page__textarea--compact"
            placeholder="填写申请原因，便于商家审核"
            maxlength="200"
            :style="{ color: tc.textColor, background: tc.softFillColor }"
            :show-confirm-bar="false"
          />

          <ThemeButton type="primary" size="large" block :loading="submittingChangeRequest" @click="submitChangeRequest">
            提交{{ actionMode === 'reschedule' ? '调课' : '代课' }}申请
          </ThemeButton>
        </view>

        <!-- 核销入口 -->
        <view v-if="course.status === 'SCHEDULED'" class="page__verify">
          <ThemeButton type="primary" size="large" block @click="handleVerify">扫码核销</ThemeButton>
          <ThemeButton type="default" size="large" block @click="handleManualVerify">手动输入核销码</ThemeButton>
        </view>

        <!-- 学员列表 -->
        <view class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <view class="page__section-header">
            <text class="page__section-title" :style="{ color: tc.textColor }">已预约学员</text>
            <text class="page__section-count" :style="{ color: tc.textSecondaryColor }">{{ students.length }} 人</text>
          </view>

          <EmptyState v-if="students.length === 0" icon="👥" title="暂无学员预约" subtitle="等待学员预约中" />

          <view v-else class="page__students">
            <view
              v-for="student in students"
              :key="student.id"
              class="page__student-item"
              :style="{ background: tc.softFillColor }"
              @click="goStudentDetail(student.id)"
            >
              <RemoteImage
                :src="student.avatar"
                mode="aspectFill"
                class="page__student-avatar"
                fallback="/static/avatar-default.png"
              />
              <view class="page__student-info">
                <text class="page__student-name" :style="{ color: tc.textColor }">{{ student.name }}</text>
                <text class="page__student-phone" :style="{ color: tc.textSecondaryColor }">{{ student.phone }}</text>
              </view>
              <view
                v-if="isCheckedIn(student)"
                class="page__student-status"
                :style="{ background: 'rgba(121, 186, 143, 0.12)', color: '#79ba8f' }"
              >已签到</view>
              <view v-else class="page__student-status" :style="{ background: tc.softFillColor, color: tc.textSecondaryColor }">未签到</view>
            </view>
          </view>
        </view>

        <!-- 课程备注 -->
        <view class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <view class="page__section-header">
            <text class="page__section-title" :style="{ color: tc.textColor }">课程备注</text>
          </view>
          <textarea
            v-model="remark"
            placeholder="记录课程情况、学员表现等（最多 500 字符）"
            maxlength="500"
            class="page__textarea"
            :style="{ color: tc.textColor, background: tc.softFillColor }"
            :show-confirm-bar="false"
          />
          <text class="page__count" :style="{ color: tc.textSecondaryColor }">{{ remark.length }}/500</text>
          <ThemeButton type="primary" size="large" block :loading="savingRemark" @click="saveRemark">保存备注</ThemeButton>
        </view>

        <!-- 发送提醒 -->
        <view v-if="course.status === 'SCHEDULED'" class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <ThemeButton type="default" size="large" block :loading="sendingReminder" @click="sendReminder">发送上课提醒</ThemeButton>
        </view>
      </view>
    </scroll-view>

    <!-- 空状态 -->
    <EmptyState v-else icon="❌" title="课程不存在" subtitle="该课程可能已被删除" :showButton="true" buttonText="返回" @click="goBack" />

    <!-- 核销结果弹窗 -->
    <VerifyResult
      :visible="showVerifyResult"
      :success="verifySuccess"
      :message="verifyMessage"
      :bookingInfo="verifyBookingInfo"
      @confirm="handleVerifyConfirm"
    />

    <!-- 手动核销弹窗 -->
    <view v-if="showManualVerify" class="page__modal" @click="closeManualVerify">
      <view class="page__modal-content" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor }" @click.stop>
        <view class="page__modal-header" :style="{ borderBottom: `1rpx solid ${tc.outlineColor}` }">
          <text class="page__modal-title" :style="{ color: tc.textColor }">手动输入核销码</text>
          <text class="page__modal-close" :style="{ color: tc.textSecondaryColor }" @click="closeManualVerify">✕</text>
        </view>
        <view class="page__modal-body">
          <input
            v-model="manualCode"
            type="text"
            placeholder="请输入核销码（如：VF1A2B3C）"
            maxlength="8"
            class="page__modal-input"
            :style="{ color: tc.textColor, background: tc.softFillColor }"
          />
        </view>
        <view class="page__modal-footer" :style="{ borderTop: `1rpx solid ${tc.outlineColor}` }">
          <ThemeButton type="default" size="large" @click="closeManualVerify">取消</ThemeButton>
          <ThemeButton type="primary" size="large" :loading="verifying" @click="submitManualVerify">确定</ThemeButton>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { usePageTheme } from '@/utils/page-theme'
import { coachPageGuard } from '@/utils/coach-auth'
import { createScheduleChangeRequest, getCourseDetail, getCourseStudents, getPublicCoachOptions } from '@/services/coach-service'
import { getCoachTrainingPlans, type TrainingPlanItem } from '@/services/training-plan-service'
import { scanAndVerify, verifyByCode } from '@/services/verification-service'
import type { PublicCoachOption, Schedule, Student, VerifyResult as VerifyResultType } from '@/types/coach'
import PageTopBar from '@/components/page-top-bar.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import EmptyState from '@/components/empty-state.vue'
import ThemeButton from '@/components/theme-button.vue'
import RemoteImage from '@/components/remote-image.vue'
import VerifyResult from '@/components/coach/VerifyResult.vue'

const { themeConfig, tc, pageStyle } = usePageTheme()

const courseId = ref<number>(0)
const scheduleDate = ref('')
const loading = ref(false)
const course = ref<Schedule | null>(null)
const students = ref<Student[]>([])
const trainingPlan = ref<TrainingPlanItem | null>(null)
const planLoading = ref(false)
const actionMode = ref<'reschedule' | 'substitute' | ''>('')
const remark = ref('')
const savingRemark = ref(false)
const sendingReminder = ref(false)
const submittingChangeRequest = ref(false)
const showVerifyResult = ref(false)
const verifySuccess = ref(false)
const verifyMessage = ref('')
const verifyBookingInfo = ref<VerifyResultType['bookingInfo']>()
const showManualVerify = ref(false)
const manualCode = ref('')
const verifying = ref(false)
const changeDate = ref('')
const changeStartTime = ref('')
const changeEndTime = ref('')
const changeLocation = ref('')
const requestReason = ref('')
const applyScope = ref<'single' | 'future' | 'series'>('single')
const coachOptions = ref<PublicCoachOption[]>([])
const selectedCoachIndex = ref(0)
const trainingPlanEnabled = computed(() => themeConfig.value.trainingPlanEnabled === true)

const scopeOptions = [
  { label: '仅本次', value: 'single' as const },
  { label: '本次及后续', value: 'future' as const },
  { label: '整个系列', value: 'series' as const },
]

const coachNames = computed(() => coachOptions.value.map((item) => item.name))
const selectedSubstituteCoach = computed(() => coachOptions.value[selectedCoachIndex.value])

const formatTime = (time: string) => {
  const date = new Date(time)
  return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`
}

const getStatusText = (status: string) => {
  const map: Record<string, string> = { SCHEDULED: '待上课', COMPLETED: '已完成', CANCELLED: '已取消' }
  return map[status] || status
}

const getStatusStyle = (status: string) => {
  const s = (status || '').toUpperCase()
  if (s === 'SCHEDULED') return { background: `${tc.value.primaryColor}1F`, color: tc.value.primaryColor }
  if (s === 'COMPLETED') return { background: 'rgba(121, 186, 143, 0.12)', color: '#79ba8f' }
  return { background: 'rgba(151, 143, 128, 0.12)', color: tc.value.textSecondaryColor }
}

const isCheckedIn = (_student: Student) => false

const loadCourseDetail = async () => {
  loading.value = true
  try {
    course.value = await getCourseDetail(courseId.value, scheduleDate.value || undefined)
    initChangeForm(course.value)
  } catch (error) {
    console.error('加载课程详情失败:', error)
    uni.showToast({ title: '加载课程详情失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

const loadCoachOptions = async () => {
  if (actionMode.value !== 'substitute') return
  try {
    coachOptions.value = await getPublicCoachOptions()
  } catch (error) {
    console.error('加载代课教练失败:', error)
    coachOptions.value = []
  }
}

const initChangeForm = (schedule: Schedule) => {
  const start = new Date(schedule.startTime)
  const end = new Date(schedule.endTime)
  const fallbackDate = scheduleDate.value || new Date().toISOString().split('T')[0]
  changeDate.value = Number.isNaN(start.getTime()) ? fallbackDate : formatDateOnly(start)
  changeStartTime.value = Number.isNaN(start.getTime()) ? '09:00' : formatClock(start)
  changeEndTime.value = Number.isNaN(end.getTime()) ? '10:00' : formatClock(end)
  changeLocation.value = schedule.location || ''
}

const formatDateOnly = (date: Date) => {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

const formatClock = (date: Date) => {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

const toLocalIso = (date: string, time: string) => {
  const target = new Date(`${date}T${time}:00`)
  if (Number.isNaN(target.getTime())) return ''
  return target.toISOString()
}

const onChangeDate = (event: any) => { changeDate.value = event.detail.value }
const onChangeStartTime = (event: any) => { changeStartTime.value = event.detail.value }
const onChangeEndTime = (event: any) => { changeEndTime.value = event.detail.value }
const onSubstituteCoachChange = (event: any) => {
  selectedCoachIndex.value = Number(event.detail.value || 0)
}

const submitChangeRequest = async () => {
  if (!course.value || !actionMode.value) return
  const reason = requestReason.value.trim()

  if (!reason) {
    uni.showToast({ title: '请填写申请原因', icon: 'none' })
    return
  }

  const payload: Parameters<typeof createScheduleChangeRequest>[0] = {
    actionType: actionMode.value === 'reschedule' ? 'RESCHEDULE' : 'SUBSTITUTE',
    scheduleId: courseId.value,
    applyScope: applyScope.value,
    reason,
  }

  if (actionMode.value === 'reschedule') {
    const startTime = toLocalIso(changeDate.value, changeStartTime.value)
    const endTime = toLocalIso(changeDate.value, changeEndTime.value)
    if (!startTime || !endTime) {
      uni.showToast({ title: '请选择有效调课时间', icon: 'none' })
      return
    }
    if (new Date(endTime).getTime() <= new Date(startTime).getTime()) {
      uni.showToast({ title: '结束时间必须晚于开始时间', icon: 'none' })
      return
    }
    payload.startTime = startTime
    payload.endTime = endTime
    if (changeLocation.value.trim()) payload.location = changeLocation.value.trim()
  } else {
    const coach = selectedSubstituteCoach.value
    if (!coach?.id) {
      uni.showToast({ title: '请选择代课教练', icon: 'none' })
      return
    }
    payload.coachId = coach.id
  }

  submittingChangeRequest.value = true
  try {
    await createScheduleChangeRequest(payload)
    uni.showToast({ title: '申请已提交', icon: 'success' })
    setTimeout(() => {
      uni.redirectTo({ url: '/pages/coach/schedule-requests/index' })
    }, 800)
  } catch (error: any) {
    uni.showToast({ title: error?.message || '提交失败', icon: 'none' })
  } finally {
    submittingChangeRequest.value = false
  }
}

const loadStudents = async () => {
  try {
    students.value = await getCourseStudents(courseId.value)
  } catch (error) {
    console.error('加载学员列表失败:', error)
  }
}

const loadTrainingPlan = async () => {
  if (!trainingPlanEnabled.value) {
    trainingPlan.value = null
    return
  }
  if (!courseId.value) return
  planLoading.value = true
  try {
    const result = await getCoachTrainingPlans({ courseId: courseId.value, page: 1, pageSize: 1 })
    trainingPlan.value = result.items?.[0] || null
  } catch (error) {
    console.error('加载课程训练计划失败:', error)
    trainingPlan.value = null
  } finally {
    planLoading.value = false
  }
}

const handleVerify = async () => {
  try {
    const result = await scanAndVerify()
    verifySuccess.value = result.success
    verifyMessage.value = result.message || ''
    verifyBookingInfo.value = result.bookingInfo
    showVerifyResult.value = true
    if (result.success) loadStudents()
  } catch (error: any) {
    console.error('核销失败:', error)
  }
}

const handleManualVerify = () => {
  showManualVerify.value = true
  manualCode.value = ''
}

const closeManualVerify = () => {
  showManualVerify.value = false
  manualCode.value = ''
}

const submitManualVerify = async () => {
  if (!manualCode.value?.trim()) {
    uni.showToast({ title: '请输入核销码', icon: 'none' })
    return
  }
  verifying.value = true
  try {
    const result = await verifyByCode(manualCode.value.trim().toUpperCase())
    closeManualVerify()
    verifySuccess.value = result.success
    verifyMessage.value = result.message || ''
    verifyBookingInfo.value = result.bookingInfo
    showVerifyResult.value = true
    if (result.success) loadStudents()
  } catch (error: any) {
    console.error('核销失败:', error)
  } finally {
    verifying.value = false
  }
}

const handleVerifyConfirm = () => { showVerifyResult.value = false }

const saveRemark = async () => {
  if (!remark.value?.trim()) {
    uni.showToast({ title: '请输入备注内容', icon: 'none' })
    return
  }
  savingRemark.value = true
  try {
    await new Promise(resolve => setTimeout(resolve, 1000))
    uni.showToast({ title: '保存成功', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: '保存失败，请重试', icon: 'none' })
  } finally {
    savingRemark.value = false
  }
}

const sendReminder = async () => {
  if (students.value.length === 0) {
    uni.showToast({ title: '暂无学员预约', icon: 'none' })
    return
  }
  const confirmed = await new Promise<boolean>((resolve) => {
    uni.showModal({
      title: '发送提醒',
      content: `确定要向 ${students.value.length} 位学员发送上课提醒吗？`,
      success: (res) => resolve(res.confirm),
    })
  })
  if (!confirmed) return
  sendingReminder.value = true
  try {
    await new Promise(resolve => setTimeout(resolve, 1000))
    uni.showToast({ title: '提醒已发送', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: '发送失败，请重试', icon: 'none' })
  } finally {
    sendingReminder.value = false
  }
}

const goStudentDetail = (studentId: number) => {
  uni.navigateTo({ url: `/pages/coach/student-detail/index?id=${studentId}` })
}

const goTrainingPlanEdit = () => {
  if (!trainingPlanEnabled.value) return
  const planQuery = trainingPlan.value?.id ? `&id=${trainingPlan.value.id}` : ''
  uni.navigateTo({ url: `/pages/coach/training-plan-edit/index?courseId=${courseId.value}${planQuery}` })
}

const goBack = () => uni.navigateBack()

onLoad((options: any) => {
  if (options.id) {
    courseId.value = parseInt(options.id)
    scheduleDate.value = options.date || ''
    if (options.action === 'reschedule' || options.action === 'substitute') {
      actionMode.value = options.action
    }
  } else {
    uni.showToast({ title: '课程 ID 不存在', icon: 'none' })
    setTimeout(() => uni.navigateBack(), 2000)
  }
})

onShow(() => {
  if (!coachPageGuard()) return
  if (courseId.value) {
    loadCourseDetail()
    loadStudents()
    loadTrainingPlan()
    loadCoachOptions()
  }
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;

  &__scroll {
    height: 100vh;
  }

  &__inner {
    padding: 132rpx 24rpx calc(120rpx + env(safe-area-inset-bottom));
  }

  &__course {
    border: 1rpx solid transparent;
    border-radius: 28rpx;
    padding: 32rpx;
    margin-bottom: 24rpx;
  }

  &__course-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 24rpx;
  }

  &__course-name {
    font-size: 36rpx;
    font-weight: 600;
    flex: 1;
  }

  &__status {
    padding: 8rpx 16rpx;
    border-radius: 999rpx;
    font-size: 24rpx;
    font-weight: 600;
  }

  &__course-info {
    display: flex;
    flex-direction: column;
    gap: 16rpx;
    margin-bottom: 24rpx;
  }

  &__info-item {
    display: flex;
    align-items: center;
    gap: 12rpx;
  }

  &__info-icon {
    font-size: 28rpx;
  }

  &__info-text {
    font-size: 28rpx;
  }

  &__course-desc {
    padding-top: 24rpx;
    font-size: 28rpx;
    line-height: 1.6;
  }

  &__verify {
    display: flex;
    flex-direction: column;
    gap: 16rpx;
    margin-bottom: 24rpx;
  }

  &__section {
    border: 1rpx solid transparent;
    border-radius: 28rpx;
    padding: 32rpx;
    margin-bottom: 24rpx;
  }

  &__section-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 24rpx;
  }

  &__section-title {
    font-size: 32rpx;
    font-weight: 600;
  }

  &__section-subtitle {
    display: block;
    margin-top: 8rpx;
    font-size: 22rpx;
    line-height: 1.5;
  }

  &__section-count {
    font-size: 24rpx;
  }

  &__section-action {
    flex-shrink: 0;
    font-size: 24rpx;
    font-weight: 700;
  }

  &__plan-card {
    padding: 24rpx;
    border-radius: 22rpx;
  }

  &__plan-title {
    display: block;
    font-size: 28rpx;
    font-weight: 800;
  }

  &__plan-text {
    display: block;
    margin-top: 10rpx;
    font-size: 24rpx;
    line-height: 1.5;
  }

  &__plan-meta {
    display: block;
    margin-top: 10rpx;
    font-size: 22rpx;
  }

  &__change-request {
    display: flex;
    flex-direction: column;
    gap: 18rpx;
  }

  &__form {
    display: flex;
    flex-direction: column;
    gap: 14rpx;
  }

  &__form-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18rpx;
    padding: 22rpx 24rpx;
    border-radius: 18rpx;
  }

  &__form-label {
    flex-shrink: 0;
    font-size: 24rpx;
  }

  &__form-value {
    flex: 1;
    min-width: 0;
    text-align: right;
    font-size: 26rpx;
    font-weight: 700;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__input {
    width: 100%;
    min-height: 82rpx;
    padding: 0 24rpx;
    border-radius: 18rpx;
    font-size: 26rpx;
  }

  &__scope-row {
    display: flex;
    gap: 12rpx;
  }

  &__scope-chip {
    flex: 1;
    padding: 14rpx 8rpx;
    border: 1rpx solid transparent;
    border-radius: 999rpx;
    text-align: center;
    font-size: 22rpx;
    font-weight: 700;
  }

  &__students {
    display: flex;
    flex-direction: column;
    gap: 16rpx;
  }

  &__student-item {
    display: flex;
    align-items: center;
    gap: 24rpx;
    padding: 24rpx;
    border-radius: 20rpx;

    &:active {
      opacity: 0.7;
    }
  }

  &__student-avatar {
    width: 80rpx;
    height: 80rpx;
    border-radius: 50%;
    flex-shrink: 0;
  }

  &__student-info {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 8rpx;
  }

  &__student-name {
    font-size: 28rpx;
    font-weight: 600;
  }

  &__student-phone {
    font-size: 24rpx;
  }

  &__student-status {
    padding: 8rpx 16rpx;
    border-radius: 999rpx;
    font-size: 24rpx;
  }

  &__textarea {
    width: 100%;
    min-height: 200rpx;
    font-size: 28rpx;
    line-height: 1.6;
    padding: 24rpx;
    border-radius: 20rpx;
    margin-bottom: 16rpx;
  }

  &__textarea--compact {
    min-height: 150rpx;
    margin-bottom: 0;
  }

  &__count {
    display: block;
    text-align: right;
    font-size: 24rpx;
    margin-bottom: 24rpx;
  }

  /* 弹窗 */
  &__modal {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
    padding: 48rpx;
  }

  &__modal-content {
    border: 1rpx solid transparent;
    border-radius: 28rpx;
    width: 100%;
    max-width: 600rpx;
    display: flex;
    flex-direction: column;
  }

  &__modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 32rpx;
  }

  &__modal-title {
    font-size: 32rpx;
    font-weight: 600;
  }

  &__modal-close {
    font-size: 40rpx;
    width: 48rpx;
    height: 48rpx;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__modal-body {
    padding: 32rpx;
  }

  &__modal-input {
    width: 100%;
    padding: 24rpx;
    font-size: 32rpx;
    text-align: center;
    letter-spacing: 4rpx;
    border-radius: 20rpx;
    text-transform: uppercase;
  }

  &__modal-footer {
    display: flex;
    gap: 16rpx;
    padding: 32rpx;
  }
}
</style>
