<template>
  <view class="page" :style="{ background: tc.bgColor }">
    <!-- Top spacing for status bar -->
    <view :style="{ height: `${statusBarHeight + 4}px` }"></view>

    <scroll-view
      scroll-y
      class="page__scroll"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
      @scrolltolower="onLoadMore"
    >
      <view class="page__body">
        <view class="page__title-block">
          <view class="page__title-row">
            <view>
              <text class="page__eyebrow" :style="{ color: tc.primaryColor }">COURSE BOOKING</text>
              <text class="page__title" :style="{ color: tc.textColor }">预约课程</text>
            </view>
            <view v-if="scheduleExportEnabled" class="page__export" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor }" @tap="exportWeeklySchedule">
              <AppIcon name="calendar" :size="28" :color="tc.primaryColor" />
              <text class="page__export-text" :style="{ color: tc.textColor }">导出本周</text>
            </view>
          </view>
        </view>

        <!-- Date Selector -->
        <scroll-view scroll-x class="date-strip" :show-scrollbar="false" enhanced>
          <view class="date-row">
            <view
              v-for="item in dateOptions"
              :key="item.date"
              class="date-chip"
              :class="{ 'date-chip--active': activeDate === item.date }"
              :style="activeDate === item.date
                ? { background: tc.primaryColor, color: '#fff' }
                : { background: tc.surfaceColor, border: `1rpx solid ${tc.outlineColor}` }"
              @tap="selectDate(item.date)"
            >
              <text
                class="date-chip__week"
                :style="{ color: activeDate === item.date ? 'rgba(255,255,255,0.86)' : tc.textSecondaryColor }"
              >{{ item.week }}</text>
              <text
                class="date-chip__day"
                :style="{ color: activeDate === item.date ? '#fff' : tc.textColor }"
              >{{ item.day }}</text>
            </view>
          </view>
        </scroll-view>

        <!-- Category Tabs -->
        <scroll-view scroll-x class="type-strip" :show-scrollbar="false" enhanced>
          <view class="type-row">
            <view
              v-for="ct in courseTypes"
              :key="String(ct.value)"
              class="type-chip"
              :style="filters.type === ct.value
                ? { background: tc.primaryColor, color: '#fff' }
                : { background: tc.surfaceColor, color: tc.textSecondaryColor, border: `1rpx solid ${tc.outlineColor}` }"
              @tap="handleFilterChange(ct.value)"
            >
              <text>{{ ct.label }}</text>
            </view>
          </view>
        </scroll-view>

        <!-- Loading -->
        <view v-if="loading && courseList.length === 0" class="state-msg">
          <text :style="{ color: tc.textMutedColor }">正在加载课程...</text>
        </view>

        <!-- Empty -->
        <view v-else-if="courseList.length === 0" class="state-msg">
          <text :style="{ color: tc.textMutedColor }">没有找到可预约课程</text>
          <text class="state-msg__sub" :style="{ color: tc.textMutedColor }" @tap="resetFilters">换个日期或筛选条件再试试</text>
        </view>

        <!-- Course Cards -->
        <view v-else class="card-list">
          <view
            v-for="course in courseList"
            :key="course.id"
            class="card"
            @tap="goToCourseDetail(course.id)"
          >
            <!-- Image -->
            <view class="card__img-wrap">
              <view v-if="!course.coverImage" class="card__img-placeholder" :style="{ background: `linear-gradient(135deg, ${tc.primaryColor}, ${tc.secondaryColor})` }">
                <text class="card__img-letter">{{ course.name?.charAt(0) || '课' }}</text>
              </view>
              <RemoteImage
                v-else
                class="card__img"
                :src="course.coverImage"
                mode="aspectFill"
                fallback="/static/course-default.png"
              />
              <view class="card__badge">
                <text class="card__badge-text" :style="{ color: tc.primaryColor }">{{ course.type === 'PRIVATE' ? '私教' : '团课' }}</text>
              </view>
            </view>

            <!-- Info -->
            <view class="card__info">
              <view class="card__row">
                <text class="card__name" :style="{ color: tc.textColor }">{{ course.name }}</text>
                <text v-if="course.capacity" class="card__price" :style="{ color: tc.primaryColor }">
                  {{ getRemainingCapacity(course) > 0 ? `余${getRemainingCapacity(course)}位` : '已满' }}
                </text>
              </view>
              <view class="card__meta">
                <view v-if="course.coachAvatar" class="card__avatar-wrap">
                  <RemoteImage
                    class="card__avatar"
                    :src="course.coachAvatar"
                    mode="aspectFill"
                    fallback="/static/avatar-default.png"
                  />
                </view>
                <view v-else class="card__avatar-dot" :style="{ background: tc.primaryColor }"></view>
                <text class="card__meta-text" :style="{ color: tc.textMutedColor }">{{ coachLabel }} {{ course.coachName || '待定' }}</text>
                <text class="card__meta-dot" :style="{ background: tc.textMutedColor }"></text>
                <text class="card__meta-text" :style="{ color: tc.textMutedColor }">{{ formatRange(course.startTime, course.endTime) }}</text>
              </view>
              <view class="card__actions">
                <view
                  class="card__book-btn"
                  :style="{ background: tc.primaryColor }"
                  @tap.stop="handleBook(course.id)"
                >
                  <text class="card__book-text">立即预约</text>
                </view>
              </view>
            </view>
          </view>
        </view>

        <!-- Load More -->
        <view v-if="hasMore && courseList.length > 0" class="load-more">
          <text :style="{ color: tc.textMutedColor }">{{ loadingMore ? '正在加载更多...' : '上拉继续查看' }}</text>
        </view>
      </view>
    </scroll-view>

    <CustomTabBar current="/pages/user/course-list/index" />
    <canvas
      canvas-id="weeklyScheduleCanvas"
      id="weeklyScheduleCanvas"
      class="schedule-canvas"
      :style="{ width: `${canvasSize.width}px`, height: `${canvasSize.height}px` }"
    />
  </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { onLoad, onShareAppMessage, onShareTimeline, onShow } from '@dcloudio/uni-app'
import { storeToRefs } from 'pinia'
import AppIcon from '@/components/AppIcon.vue'
import CustomTabBar from '@/components/CustomTabBar/index.vue'
import RemoteImage from '@/components/remote-image.vue'
import { getCourseList } from '@/services/course-service'
import { useThemeStore } from '@/store/theme'
import { useUserStore } from '@/store/user'
import { resolveThemeConfig } from '@/utils/theme-config'
import type { Course, CourseListParams, CourseType } from '@/types'
import { syncCustomTabBar } from '@/utils/navigation'
import {
  applySharedTenant,
  buildSharePath,
  buildTenantShareQuery,
  buildTimelineQuery,
  enableShareMenu,
  getShareImage,
} from '@/utils/share'

const themeStore = useThemeStore()
const userStore = useUserStore()
const { themeConfig } = storeToRefs(themeStore)
const tc = computed(() => resolveThemeConfig(themeConfig.value as any))
const coachLabel = computed(() => themeConfig.value.coachLabel || '教练')
const storeName = computed(() => themeConfig.value.storeNameDisplay || themeConfig.value.storeName || '跃顶TOPLEAD')
const scheduleExportEnabled = computed(() => themeConfig.value.scheduleExportEnabled === true)

const statusBarHeight = ref(0)
const loading = ref(false)
const refreshing = ref(false)
const loadingMore = ref(false)
const hasMore = ref(true)
const page = ref(1)
const pageSize = 10
const courseList = ref<Course[]>([])
const exporting = ref(false)
const canvasSize = reactive({ width: 750, height: 1000 })

const courseTypes = [
  { label: '全部课程', value: undefined },
  { label: '团课', value: 'GROUP' as CourseType },
  { label: '私教', value: 'PRIVATE' as CourseType },
]
const filters = reactive<{ type?: CourseType }>({ type: undefined })

// Date options
const today = new Date()
const weeks = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const toDateLabel = (value: Date) => {
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
const dateOptions = Array.from({ length: 7 }, (_, i) => {
  const d = new Date(today)
  d.setDate(today.getDate() + i)
  return {
    date: toDateLabel(d),
    week: weeks[d.getDay()],
    day: String(d.getDate()),
  }
})
const activeDate = ref(dateOptions[0]?.date || '')

const getRemainingCapacity = (course: Course) =>
  Math.max(0, Number(course.capacity || 0) - Number(course.bookedCount || 0))

const formatRange = (start?: string, end?: string) => {
  if (!start) return ''
  const s = new Date(start)
  const e = end ? new Date(end) : null
  if (Number.isNaN(s.getTime())) return ''
  const pad = (v: number) => String(v).padStart(2, '0')
  const st = `${pad(s.getHours())}:${pad(s.getMinutes())}`
  if (!e || Number.isNaN(e.getTime())) return st
  return `${st} - ${pad(e.getHours())}:${pad(e.getMinutes())}`
}

const weekLabel = (date: string) => {
  const d = new Date(date)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

const getWeekRange = (date: string) => {
  const base = new Date(date)
  if (Number.isNaN(base.getTime())) {
    return { startDate: activeDate.value, endDate: activeDate.value }
  }
  const day = base.getDay()
  const start = new Date(base)
  start.setDate(base.getDate() - (day === 0 ? 6 : day - 1))
  const end = new Date(start)
  end.setDate(start.getDate() + 6)
  return {
    startDate: toDateLabel(start),
    endDate: toDateLabel(end),
  }
}

const consumePendingType = () => {
  const pending = uni.getStorageSync('courseListType')
  if (pending === 'GROUP' || pending === 'PRIVATE') {
    filters.type = pending
    uni.removeStorageSync('courseListType')
    return true
  }
  return false
}

const loadCourses = async (isLoadMore = false) => {
  if (isLoadMore) {
    loadingMore.value = true
  } else {
    loading.value = true
    page.value = 1
  }
  try {
    const params: CourseListParams = {
      page: page.value,
      pageSize,
      type: filters.type,
      startDate: activeDate.value,
      endDate: activeDate.value,
    }
    const result = await getCourseList(params)
    const items = Array.isArray(result?.items) ? result.items : []
    courseList.value = isLoadMore ? [...courseList.value, ...items] : items
    hasMore.value = Number(result?.totalPages || 1) > page.value
  } catch (error) {
    console.error('loadCourses failed', error)
    if (!isLoadMore) courseList.value = []
  } finally {
    loading.value = false
    loadingMore.value = false
    refreshing.value = false
  }
}

const selectDate = (date: string) => {
  if (activeDate.value === date) return
  activeDate.value = date
  loadCourses()
}

const handleFilterChange = (value?: CourseType) => {
  if (filters.type === value) return
  filters.type = value
  loadCourses()
}

const resetFilters = () => {
  filters.type = undefined
  activeDate.value = dateOptions[0]?.date || ''
  loadCourses()
}

const goToCourseDetail = (id: number) => {
  uni.navigateTo({ url: `/pages/user/course-detail/index?id=${id}` })
}

const handleBook = (courseId: number) => {
  if (!userStore.checkAuth()) return
  uni.navigateTo({ url: `/pages/user/booking/index?courseId=${courseId}` })
}

const drawWrappedText = (ctx: any, text: string, x: number, y: number, maxWidth: number, lineHeight: number, maxLines = 2) => {
  const source = String(text || '')
  let line = ''
  let lineCount = 0
  for (let index = 0; index < source.length; index += 1) {
    const testLine = line + source[index]
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, y)
      line = source[index]
      y += lineHeight
      lineCount += 1
      if (lineCount >= maxLines - 1) break
    } else {
      line = testLine
    }
  }
  if (line) ctx.fillText(line, x, y)
}

const exportWeeklySchedule = async () => {
  if (exporting.value) return
  if (!scheduleExportEnabled.value) {
    uni.showToast({ title: '当前店铺未开启课表导出', icon: 'none' })
    return
  }
  exporting.value = true
  uni.showLoading({ title: '生成课表中...', mask: true })
  try {
    const range = getWeekRange(activeDate.value)
    const result = await getCourseList({
      page: 1,
      pageSize: 100,
      startDate: range.startDate,
      endDate: range.endDate,
      type: filters.type,
      forExport: true,
    })
    const weeklyCourses = result.items || []
    const grouped = new Map<string, Course[]>()
    weeklyCourses.forEach((item) => {
      const startTime = item.startTime ? new Date(item.startTime) : null
      const key = startTime && !Number.isNaN(startTime.getTime()) ? toDateLabel(startTime) : range.startDate
      grouped.set(key, [...(grouped.get(key) || []), item])
    })

    const dates = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(range.startDate)
      date.setDate(date.getDate() + index)
      return toDateLabel(date)
    })
    const rowCount = Math.max(weeklyCourses.length, 3)
    canvasSize.height = Math.max(980, 300 + rowCount * 92 + 120)

    const ctx = uni.createCanvasContext('weeklyScheduleCanvas')
    ctx.setFillStyle('#F6EBDD')
    ctx.fillRect(0, 0, canvasSize.width, canvasSize.height)
    ctx.setFillStyle('#211A13')
    ctx.setFontSize(36)
    ctx.fillText(storeName.value, 48, 72)
    ctx.setFontSize(58)
    ctx.fillText('本周课程表', 48, 138)
    ctx.setFillStyle('#8B846F')
    ctx.setFontSize(24)
    ctx.fillText(`${weekLabel(range.startDate)} - ${weekLabel(range.endDate)} · ${weeklyCourses.length} 节课`, 50, 184)

    let y = 244
    dates.forEach((date, index) => {
      const items = grouped.get(date) || []
      ctx.setFillStyle('#211A13')
      ctx.setFontSize(28)
      ctx.fillText(`${weeks[(index + 1) % 7]} ${weekLabel(date)}`, 50, y)
      y += 24

      if (items.length === 0) {
        ctx.setFillStyle('#EFE2CF')
        ctx.fillRect(48, y, 654, 64)
        ctx.setFillStyle('#8B846F')
        ctx.setFontSize(22)
        ctx.fillText('暂无课程安排', 74, y + 40)
        y += 86
        return
      }

      items.forEach((item) => {
        ctx.setFillStyle('#FFFFFF')
        ctx.fillRect(48, y, 654, 78)
        ctx.setFillStyle(tc.value.primaryColor || '#D7C690')
        ctx.fillRect(48, y, 8, 78)
        ctx.setFillStyle('#211A13')
        ctx.setFontSize(24)
        ctx.fillText(formatRange(item.startTime, item.endTime), 74, y + 30)
        ctx.setFontSize(26)
        drawWrappedText(ctx, item.name || '课程', 230, y + 30, 250, 30, 1)
        ctx.setFillStyle('#8B846F')
        ctx.setFontSize(21)
        drawWrappedText(ctx, `${coachLabel.value} ${item.coachName || '待定'} · ${item.location || '待定场地'}`, 230, y + 60, 390, 24, 1)
        y += 96
      })
    })

    ctx.setFillStyle('#8B846F')
    ctx.setFontSize(22)
    ctx.fillText('由 TOPLEAD 生成，课程安排以门店实时信息为准', 50, canvasSize.height - 50)

    await new Promise<void>((resolve) => ctx.draw(false, () => resolve()))
    const tempFilePath = await new Promise<string>((resolve, reject) => {
      uni.canvasToTempFilePath({
        canvasId: 'weeklyScheduleCanvas',
        width: canvasSize.width,
        height: canvasSize.height,
        destWidth: canvasSize.width,
        destHeight: canvasSize.height,
        success: (res) => resolve(res.tempFilePath),
        fail: reject,
      })
    })

    uni.saveImageToPhotosAlbum({
      filePath: tempFilePath,
      success: () => uni.showToast({ title: '已保存到相册', icon: 'success' }),
      fail: () => {
        uni.previewImage({ urls: [tempFilePath] })
        uni.showToast({ title: '已生成，长按图片保存', icon: 'none' })
      },
    })
  } catch (error) {
    console.error('导出本周课表失败:', error)
    uni.showToast({ title: '导出失败', icon: 'none' })
  } finally {
    uni.hideLoading()
    exporting.value = false
  }
}

const onRefresh = () => {
  refreshing.value = true
  loadCourses()
}

const onLoadMore = () => {
  if (loadingMore.value || !hasMore.value) return
  page.value += 1
  loadCourses(true)
}

onLoad((options) => {
  applySharedTenant(options)
  enableShareMenu()
  const sys = uni.getSystemInfoSync()
  statusBarHeight.value = sys.statusBarHeight || 0
  consumePendingType()
  loadCourses()
})

onShow(() => {
  syncCustomTabBar(1)
  if (consumePendingType()) loadCourses()
})

onShareAppMessage(() => ({
  title: `${storeName.value} · 课程预约`,
  path: buildSharePath('/pages/user/course-list/index', buildTenantShareQuery()),
  imageUrl: getShareImage(themeConfig.value.bannerUrl, themeConfig.value.listImage),
}))

onShareTimeline(() => ({
  title: `${storeName.value} · 课程预约`,
  query: buildTimelineQuery(),
  imageUrl: getShareImage(themeConfig.value.bannerUrl, themeConfig.value.listImage),
}))
</script>

<style lang="scss" scoped>
.page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.page__scroll {
  flex: 1;
  min-height: 0;
  height: auto;
}

.page__body {
  padding: 34rpx 24rpx calc(220rpx + env(safe-area-inset-bottom));
}

.page__title-block {
  margin-bottom: 26rpx;
  padding: 0 4rpx;
}

.page__title-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 18rpx;
}

.page__eyebrow {
  display: block;
  font-size: 18rpx;
  line-height: 1;
  font-weight: 800;
  letter-spacing: 3rpx;
}

.page__title {
  display: block;
  margin-top: 12rpx;
  font-size: 44rpx;
  line-height: 1.12;
  font-weight: 900;
}

.page__export {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 16rpx 18rpx;
  border: 1rpx solid transparent;
  border-radius: 999rpx;
  flex-shrink: 0;
}

.page__export-text {
  font-size: 22rpx;
  font-weight: 800;
}

/* ── Date Strip ── */
.date-strip {
  white-space: nowrap;
}

.date-row {
  display: inline-flex;
  gap: 16rpx;
  padding: 0;
}

.date-chip {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 112rpx;
  height: 128rpx;
  border-radius: 28rpx;
  flex-shrink: 0;
  box-sizing: border-box;
}

.date-chip__week {
  font-size: 20rpx;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 2rpx;
}

.date-chip__day {
  margin-top: 6rpx;
  font-size: 38rpx;
  font-weight: 800;
}

/* ── Type Strip ── */
.type-strip {
  margin-top: 18rpx;
  white-space: nowrap;
}

.type-row {
  display: inline-flex;
  gap: 12rpx;
  padding: 4rpx 0;
}

.type-chip {
  padding: 18rpx 40rpx;
  border-radius: 999rpx;
  font-size: 24rpx;
  font-weight: 700;
  letter-spacing: 2rpx;
  flex-shrink: 0;
}

/* ── State Messages ── */
.state-msg {
  padding: 120rpx 0 60rpx;
  text-align: center;
  font-size: 26rpx;
}

.state-msg__sub {
  display: block;
  margin-top: 12rpx;
  font-size: 22rpx;
  text-decoration: underline;
}

/* ── Card List ── */
.card-list {
  margin-top: 32rpx;
  display: flex;
  flex-direction: column;
  gap: 60rpx;
}

.card__img-wrap {
  position: relative;
  border-radius: 32rpx;
  overflow: hidden;
  aspect-ratio: 4 / 3;
  margin-bottom: 20rpx;
}

.card__img,
.card__img-placeholder {
  width: 100%;
  height: 100%;
}

.card__img-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
}

.card__img-letter {
  font-size: 120rpx;
  font-weight: 900;
  color: rgba(255, 255, 255, 0.25);
}

.card__badge {
  position: absolute;
  top: 24rpx;
  left: 24rpx;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(8rpx);
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
}

.card__badge-text {
  font-size: 20rpx;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 2rpx;
}

.card__info {
  padding: 0 4rpx;
}

.card__row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.card__name {
  font-size: 38rpx;
  line-height: 1.25;
  font-weight: 800;
  flex: 1;
}

.card__price {
  font-size: 36rpx;
  font-weight: 700;
  margin-left: 16rpx;
  flex-shrink: 0;
}

.card__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 12rpx;
}

.card__avatar-wrap {
  width: 48rpx;
  height: 48rpx;
  border-radius: 50%;
  overflow: hidden;
}

.card__avatar {
  width: 100%;
  height: 100%;
}

.card__avatar-dot {
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
}

.card__meta-text {
  font-size: 24rpx;
  line-height: 1.45;
  font-weight: 600;
}

.card__meta-dot {
  width: 6rpx;
  height: 6rpx;
  border-radius: 50%;
  opacity: 0.5;
}

.card__actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 16rpx;
}

.card__book-btn {
  padding: 18rpx 40rpx;
  border-radius: 16rpx;
  display: inline-flex;
  align-items: center;
}

.card__book-text {
  font-size: 26rpx;
  font-weight: 700;
  color: #fff;
  letter-spacing: 2rpx;
}

/* ── Load More ── */
.load-more {
  padding: 32rpx 0;
  text-align: center;
  font-size: 22rpx;
}

.schedule-canvas {
  position: fixed;
  left: -9999px;
  top: 0;
  z-index: -1;
  pointer-events: none;
}
</style>
