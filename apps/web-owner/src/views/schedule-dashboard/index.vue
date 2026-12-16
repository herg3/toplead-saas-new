<template>
  <div class="schedule-dashboard-page">
    <div class="page-header">
      <div>
        <h1 class="page-title">排课驾驶舱</h1>
        <p class="page-subtitle">从排课量、满班、候补和冲突视角统一查看当前排课运行状态。</p>
      </div>
      <div class="page-actions">
        <el-radio-group v-model="filters.view" @change="loadTimeline">
          <el-radio-button label="week">周视图</el-radio-button>
          <el-radio-button label="day">日视图</el-radio-button>
        </el-radio-group>
        <el-button @click="handleReset">重置</el-button>
        <el-button type="primary" @click="handleSearch">刷新</el-button>
      </div>
    </div>

    <div class="card filter-card">
      <el-form :model="filters" inline>
        <el-form-item label="日期">
          <el-date-picker
            v-model="filters.date"
            type="date"
            placeholder="选择日期"
            style="width: 160px"
            @change="loadTimeline"
          />
        </el-form-item>
        <el-form-item label="课程">
          <el-select v-model="filters.courseId" clearable placeholder="全部课程" style="width: 180px">
            <el-option v-for="item in courseList" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="教练">
          <el-select v-model="filters.coachId" clearable placeholder="全部教练" style="width: 160px">
            <el-option v-for="item in coachList" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="资源">
          <el-select v-model="filters.resourceId" clearable placeholder="全部教室" style="width: 180px">
            <el-option v-for="item in resourceList" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
      </el-form>
    </div>

    <div class="stats-grid">
      <div v-for="item in statCards" :key="item.label" class="stat-card card">
        <div class="stat-label">{{ item.label }}</div>
        <div class="stat-value">{{ item.value }}</div>
        <div class="stat-desc">{{ item.desc }}</div>
      </div>
    </div>

    <div class="content-grid">
      <div class="main-column">
        <div class="card panel-card">
          <div class="panel-header">
            <div>
              <div class="panel-title">时间轴视图</div>
              <div class="panel-subtitle">{{ timelineTitle }}</div>
            </div>
          </div>

          <div v-if="timelineData.groups.length" class="timeline-groups">
            <div v-for="group in timelineData.groups" :key="group.date" class="timeline-group">
              <div class="timeline-date">
                <div class="timeline-date__day">{{ formatDate(group.date, 'MM-DD') }}</div>
                <div class="timeline-date__week">{{ formatDate(group.date, 'ddd') }}</div>
              </div>
              <div class="timeline-items">
                <div v-if="!group.schedules.length" class="timeline-empty">当天暂无排课</div>
                <div
                  v-for="item in group.schedules"
                  :key="item.id"
                  class="timeline-item"
                  :class="{
                    full: item.isFull,
                    warning: item.hasWaitlist,
                    danger: item.hasConflict,
                  }"
                >
                  <div class="timeline-item__top">
                    <div class="timeline-item__name">{{ item.course?.name || item.courseName || `排课 #${item.id}` }}</div>
                    <div class="timeline-item__time">{{ formatTimeRange(item.startTime, item.endTime) }}</div>
                  </div>
                  <div class="timeline-item__meta">
                    <span>{{ item.coach?.name || item.coachName || '-' }}</span>
                    <span>{{ item.resource?.name || item.location || '未设置地点' }}</span>
                    <span>{{ item.bookedCount }}/{{ item.maxStudents || item.capacity || 0 }}</span>
                  </div>
                  <div class="timeline-item__tags">
                    <el-tag v-if="item.isFull" type="success" size="small">满班</el-tag>
                    <el-tag v-if="item.hasWaitlist" type="warning" size="small">候补 {{ item.waitlistCount }}</el-tag>
                    <el-tag v-if="item.hasConflict" type="danger" size="small">冲突</el-tag>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <el-empty v-else description="当前条件下暂无排课数据" />
        </div>

        <div class="card panel-card">
          <div class="panel-header">
            <div>
              <div class="panel-title">冲突中心</div>
              <div class="panel-subtitle">优先查看教练冲突和教室冲突，便于排课纠偏。</div>
            </div>
          </div>

          <el-table :data="conflictData.list" size="small" empty-text="当前时间范围内无冲突">
            <el-table-column label="日期" width="110">
              <template #default="{ row }">
                {{ formatDate(row.date, 'MM-DD') }}
              </template>
            </el-table-column>
            <el-table-column label="类型" width="100">
              <template #default="{ row }">
                <el-tag :type="row.type === 'COACH' ? 'danger' : 'warning'" size="small">
                  {{ row.type === 'COACH' ? '教练冲突' : '资源冲突' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="冲突对象" min-width="140">
              <template #default="{ row }">
                {{ row.coachName || row.resourceName || '-' }}
              </template>
            </el-table-column>
            <el-table-column label="重叠时段" min-width="140">
              <template #default="{ row }">
                {{ formatTimeRange(row.overlapStart, row.overlapEnd) }}
              </template>
            </el-table-column>
            <el-table-column label="涉及排课" min-width="300">
              <template #default="{ row }">
                <div class="conflict-schedules">
                  <div v-for="item in row.schedules" :key="item.id" class="conflict-schedule">
                    {{ item.course?.name || item.courseName || `排课 #${item.id}` }} ·
                    {{ formatTimeRange(item.startTime, item.endTime) }} ·
                    {{ item.coach?.name || item.coachName || '-' }}
                  </div>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="120" fixed="right">
              <template #default="{ row }">
                <el-button type="primary" link @click="openResolveDialog(row)">处理冲突</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>

      <div class="side-column">
        <div class="card panel-card">
          <div class="panel-header">
            <div>
              <div class="panel-title">风险热点</div>
              <div class="panel-subtitle">优先处理满班、候补和冲突叠加课程。</div>
            </div>
          </div>
          <div v-if="dashboardData.hotspots.length" class="hotspot-list">
            <div v-for="item in dashboardData.hotspots" :key="item.id" class="hotspot-item">
              <div class="hotspot-item__title">{{ item.course?.name || item.courseName || `排课 #${item.id}` }}</div>
              <div class="hotspot-item__meta">{{ formatDate(item.startTime, 'MM-DD HH:mm') }} · {{ item.coach?.name || item.coachName || '-' }}</div>
              <div class="hotspot-item__stats">
                <span>报名 {{ item.bookedCount }}/{{ item.maxStudents || item.capacity || 0 }}</span>
                <span v-if="item.waitlistCount">候补 {{ item.waitlistCount }}</span>
              </div>
            </div>
          </div>
          <el-empty v-else description="暂无热点课程" />
        </div>

        <div class="card panel-card">
          <div class="panel-header">
            <div>
              <div class="panel-title">教练负载</div>
              <div class="panel-subtitle">按课节量和满班节数排序。</div>
            </div>
          </div>
          <div v-if="dashboardData.coachLoad.length" class="rank-list">
            <div v-for="item in dashboardData.coachLoad" :key="item.coachId" class="rank-item">
              <div class="rank-item__name">{{ item.coachName }}</div>
              <div class="rank-item__meta">{{ item.scheduleCount }} 节 · 满班 {{ item.fullCount }} 节</div>
            </div>
          </div>
          <el-empty v-else description="暂无教练排课数据" />
        </div>

        <div class="card panel-card">
          <div class="panel-header">
            <div>
              <div class="panel-title">资源负载</div>
              <div class="panel-subtitle">便于识别高频占用教室。</div>
            </div>
          </div>
          <div v-if="dashboardData.resourceLoad.length" class="rank-list">
            <div v-for="item in dashboardData.resourceLoad" :key="item.resourceId" class="rank-item">
              <div class="rank-item__name">{{ item.resourceName }}</div>
              <div class="rank-item__meta">{{ item.scheduleCount }} 节 · 利用率 {{ item.utilizationRate }}%</div>
            </div>
          </div>
          <el-empty v-else description="暂无资源占用数据" />
        </div>
      </div>
    </div>

    <el-dialog v-model="resolveDialogVisible" title="处理冲突" width="640px">
      <el-form ref="resolveFormRef" :model="resolveForm" :rules="resolveRules" label-width="100px">
        <el-form-item label="目标排课" prop="scheduleId">
          <el-select v-model="resolveForm.scheduleId" style="width: 100%" @change="handleScheduleChange">
            <el-option
              v-for="item in currentConflictSchedules"
              :key="item.id"
              :label="`${item.course?.name || item.courseName || `排课 #${item.id}`} · ${formatTimeRange(item.startTime, item.endTime)}`"
              :value="item.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="处理方式" prop="actionType">
          <el-radio-group v-model="resolveForm.actionType">
            <el-radio-button label="SUBSTITUTE">换教练</el-radio-button>
            <el-radio-button label="RESCHEDULE">调课</el-radio-button>
            <el-radio-button label="CHANGE_RESOURCE">换资源</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="resolveForm.actionType === 'SUBSTITUTE'" label="新教练" prop="coachId">
          <el-select v-model="resolveForm.coachId" clearable style="width: 100%">
            <el-option v-for="item in coachList" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <template v-if="resolveForm.actionType === 'RESCHEDULE'">
          <el-form-item label="开始时间" prop="startTime">
            <el-date-picker
              v-model="resolveForm.startTime"
              type="datetime"
              style="width: 100%"
              placeholder="选择开始时间"
            />
          </el-form-item>
          <el-form-item label="结束时间" prop="endTime">
            <el-date-picker
              v-model="resolveForm.endTime"
              type="datetime"
              style="width: 100%"
              placeholder="选择结束时间"
            />
          </el-form-item>
        </template>
        <el-form-item v-if="resolveForm.actionType === 'CHANGE_RESOURCE'" label="新资源" prop="resourceId">
          <el-select v-model="resolveForm.resourceId" clearable style="width: 100%">
            <el-option v-for="item in resourceList" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="地点">
          <el-input v-model="resolveForm.location" placeholder="可同步更新地点" />
        </el-form-item>
        <el-form-item label="人数上限">
          <el-input-number v-model="resolveForm.maxStudents" :min="1" :max="50" />
        </el-form-item>
      </el-form>

      <div v-if="resolvePreview" class="resolve-preview">
        <div class="resolve-preview__title">影响预览</div>
        <div class="resolve-preview__line">影响排课：{{ resolvePreview.affectedSchedules }} 节</div>
        <div class="resolve-preview__line">影响预约：{{ resolvePreview.affectedBookings }} 笔</div>
        <div class="resolve-preview__line">影响候补：{{ resolvePreview.affectedWaitlists }} 笔</div>
        <div class="resolve-preview__line">通知用户：{{ resolvePreview.notifyUsers }} 人</div>
        <div v-if="resolvePreview.validationErrors?.length" class="resolve-preview__error">
          {{ resolvePreview.validationErrors.join('；') }}
        </div>
      </div>

      <template #footer>
        <el-button @click="resolveDialogVisible = false">取消</el-button>
        <el-button @click="handleResolvePreview">先预览</el-button>
        <el-button type="primary" :loading="resolveSubmitting" @click="handleResolveSubmit">执行处理</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import dayjs from 'dayjs'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import type {
  Coach,
  Course,
  Schedule,
  ScheduleConflictPageData,
  ScheduleDashboardData,
  ScheduleResource,
  ScheduleTimelineData,
} from '@/types'
import { coachApi, courseApi, scheduleResourceApi } from '@/api'

const filters = reactive({
  view: 'week' as 'day' | 'week',
  date: dayjs().format('YYYY-MM-DD'),
  courseId: undefined as number | undefined,
  coachId: undefined as number | undefined,
  resourceId: undefined as number | undefined,
})

const courseList = ref<Course[]>([])
const coachList = ref<Coach[]>([])
const resourceList = ref<ScheduleResource[]>([])
const resolveDialogVisible = ref(false)
const resolveSubmitting = ref(false)
const resolveFormRef = ref<FormInstance>()
const selectedConflict = ref<ScheduleConflictPageData['list'][number] | null>(null)
const resolvePreview = ref<null | {
  affectedSchedules: number
  affectedBookings: number
  affectedWaitlists: number
  notifyUsers: number
  canApply: boolean
  validationErrors: string[]
}>(null)

const resolveForm = reactive({
  scheduleId: undefined as number | undefined,
  actionType: 'SUBSTITUTE' as 'SUBSTITUTE' | 'RESCHEDULE' | 'CHANGE_RESOURCE',
  coachId: undefined as number | undefined,
  resourceId: undefined as number | undefined,
  startTime: '' as string | Date,
  endTime: '' as string | Date,
  location: '',
  maxStudents: 10,
})

const dashboardData = ref<ScheduleDashboardData>({
  startDate: filters.date,
  endDate: filters.date,
  summary: {
    totalSchedules: 0,
    todaySchedules: 0,
    fullSchedules: 0,
    waitlistSchedules: 0,
    conflictSchedules: 0,
    conflictCount: 0,
    pendingNotifications: 0,
    activeRules: 0,
    pausedRules: 0,
    exceptionCount: 0,
  },
  hotspots: [],
  coachLoad: [],
  resourceLoad: [],
  conflicts: [],
})

const timelineData = ref<ScheduleTimelineData>({
  view: filters.view,
  startDate: filters.date,
  endDate: filters.date,
  summary: {
    totalSchedules: 0,
    fullSchedules: 0,
    waitlistSchedules: 0,
    conflictSchedules: 0,
  },
  groups: [],
})

const conflictData = ref<ScheduleConflictPageData>({
  startDate: filters.date,
  endDate: filters.date,
  total: 0,
  page: 1,
  pageSize: 20,
  totalPages: 1,
  summary: {
    coachConflicts: 0,
    resourceConflicts: 0,
    affectedSchedules: 0,
  },
  list: [],
})

const resolveRules: FormRules = {
  scheduleId: [{ required: true, message: '请选择要处理的排课', trigger: 'change' }],
}

const currentConflictSchedules = computed<Schedule[]>(() => selectedConflict.value?.schedules || [])

const statCards = computed(() => [
  {
    label: '排课总量',
    value: dashboardData.value.summary.totalSchedules,
    desc: `${dashboardData.value.startDate} 至 ${dashboardData.value.endDate}`,
  },
  {
    label: '今日课节',
    value: dashboardData.value.summary.todaySchedules,
    desc: '当天计划进行中的课程节数',
  },
  {
    label: '满班 / 候补',
    value: `${dashboardData.value.summary.fullSchedules} / ${dashboardData.value.summary.waitlistSchedules}`,
    desc: '用于观察供需紧张课程',
  },
  {
    label: '冲突 / 待通知',
    value: `${dashboardData.value.summary.conflictCount} / ${dashboardData.value.summary.pendingNotifications}`,
    desc: '排课异常和通知积压',
  },
  {
    label: '生效规则',
    value: dashboardData.value.summary.activeRules,
    desc: `暂停 ${dashboardData.value.summary.pausedRules} 条`,
  },
  {
    label: '例外规则',
    value: dashboardData.value.summary.exceptionCount,
    desc: '当前时间范围内的例外变更',
  },
])

const timelineTitle = computed(() => {
  const mode = filters.view === 'day' ? '日视图' : '周视图'
  return `${mode} · ${timelineData.value.startDate} 至 ${timelineData.value.endDate}`
})

const getRangeParams = () => {
  const anchor = dayjs(filters.date)
  const startDate = filters.view === 'day' ? anchor : anchor.startOf('week')
  const endDate = filters.view === 'day' ? anchor : anchor.endOf('week')

  return {
    startDate: startDate.format('YYYY-MM-DD'),
    endDate: endDate.format('YYYY-MM-DD'),
    courseId: filters.courseId,
    coachId: filters.coachId,
    resourceId: filters.resourceId,
  }
}

const loadMeta = async () => {
  const [courseResult, coachResult, resourceResult] = await Promise.all([
    courseApi.getList({ page: 1, pageSize: 100 }),
    coachApi.getList({ page: 1, pageSize: 100 }),
    scheduleResourceApi.getList({ page: 1, pageSize: 100 }),
  ])

  courseList.value = courseResult.list || []
  coachList.value = coachResult.list || []
  resourceList.value = resourceResult.list || []
}

const loadDashboard = async () => {
  dashboardData.value = await courseApi.getScheduleDashboard(getRangeParams())
}

const loadTimeline = async () => {
  timelineData.value = await courseApi.getScheduleTimeline({
    ...getRangeParams(),
    view: filters.view,
    date: filters.date,
  })
}

const loadConflicts = async () => {
  conflictData.value = await courseApi.getScheduleConflicts({
    ...getRangeParams(),
    page: 1,
    pageSize: 20,
  })
}

const handleSearch = async () => {
  await Promise.all([loadDashboard(), loadTimeline(), loadConflicts()])
}

const handleReset = async () => {
  filters.view = 'week'
  filters.date = dayjs().format('YYYY-MM-DD')
  filters.courseId = undefined
  filters.coachId = undefined
  filters.resourceId = undefined
  await handleSearch()
}

const formatDate = (value?: string | Date, pattern = 'YYYY-MM-DD') => {
  return value ? dayjs(value).format(pattern) : '-'
}

const formatTimeRange = (startTime?: string | Date, endTime?: string | Date) => {
  if (!startTime || !endTime) {
    return '-'
  }
  return `${dayjs(startTime).format('HH:mm')} - ${dayjs(endTime).format('HH:mm')}`
}

const openResolveDialog = (row: ScheduleConflictPageData['list'][number]) => {
  selectedConflict.value = row
  const target = row.schedules[0]
  resolveForm.scheduleId = target?.id
  resolveForm.actionType = row.type === 'COACH' ? 'SUBSTITUTE' : 'CHANGE_RESOURCE'
  resolveForm.coachId = undefined
  resolveForm.resourceId = undefined
  resolveForm.startTime = target?.startTime || ''
  resolveForm.endTime = target?.endTime || ''
  resolveForm.location = target?.location || ''
  resolveForm.maxStudents = target?.maxStudents || target?.capacity || 10
  resolvePreview.value = null
  resolveDialogVisible.value = true
}

const handleScheduleChange = (scheduleId: number) => {
  const target = currentConflictSchedules.value.find((item) => item.id === scheduleId)
  if (!target) return
  resolveForm.startTime = target.startTime
  resolveForm.endTime = target.endTime
  resolveForm.location = target.location || ''
  resolveForm.maxStudents = target.maxStudents || target.capacity || 10
  resolvePreview.value = null
}

const validateResolveForm = () => {
  if (!resolveForm.scheduleId) {
    ElMessage.error('请选择要处理的排课')
    return false
  }
  if (resolveForm.actionType === 'SUBSTITUTE' && !resolveForm.coachId) {
    ElMessage.error('请选择新教练')
    return false
  }
  if (resolveForm.actionType === 'CHANGE_RESOURCE' && !resolveForm.resourceId) {
    ElMessage.error('请选择新资源')
    return false
  }
  if (resolveForm.actionType === 'RESCHEDULE' && (!resolveForm.startTime || !resolveForm.endTime)) {
    ElMessage.error('请补全调课时间')
    return false
  }
  return true
}

const buildResolvePayload = () => {
  if (!resolveForm.scheduleId) return null

  if (resolveForm.actionType === 'SUBSTITUTE') {
    return {
      preview: {
        actionType: 'SUBSTITUTE' as const,
        coachId: resolveForm.coachId,
        location: resolveForm.location || undefined,
        maxStudents: resolveForm.maxStudents,
        applyScope: 'single' as const,
      },
      submit: () =>
        courseApi.substituteSchedule(resolveForm.scheduleId!, {
          coachId: resolveForm.coachId!,
          applyScope: 'single',
          reason: '冲突中心处理',
        }),
    }
  }

  if (resolveForm.actionType === 'CHANGE_RESOURCE') {
    return {
      preview: {
        actionType: 'RESCHEDULE' as const,
        resourceId: resolveForm.resourceId,
        location: resolveForm.location || undefined,
        maxStudents: resolveForm.maxStudents,
        applyScope: 'single' as const,
      },
      submit: () =>
        courseApi.updateSchedule(resolveForm.scheduleId!, {
          resourceId: resolveForm.resourceId,
          location: resolveForm.location || undefined,
          maxStudents: resolveForm.maxStudents,
          applyScope: 'single',
          actionType: 'RESCHEDULE',
          reason: '冲突中心处理',
        }),
    }
  }

  return {
    preview: {
      actionType: 'RESCHEDULE' as const,
      startTime: dayjs(resolveForm.startTime).format('YYYY-MM-DDTHH:mm:ss'),
      endTime: dayjs(resolveForm.endTime).format('YYYY-MM-DDTHH:mm:ss'),
      location: resolveForm.location || undefined,
      maxStudents: resolveForm.maxStudents,
      applyScope: 'single' as const,
    },
    submit: () =>
      courseApi.rescheduleSchedule(resolveForm.scheduleId!, {
        startTime: dayjs(resolveForm.startTime).format('YYYY-MM-DDTHH:mm:ss'),
        endTime: dayjs(resolveForm.endTime).format('YYYY-MM-DDTHH:mm:ss'),
        location: resolveForm.location || undefined,
        maxStudents: resolveForm.maxStudents,
        applyScope: 'single',
        reason: '冲突中心处理',
      }),
  }
}

const handleResolvePreview = async () => {
  if (!validateResolveForm()) return
  const payload = buildResolvePayload()
  if (!payload || !resolveForm.scheduleId) return
  resolvePreview.value = await courseApi.previewScheduleChange(resolveForm.scheduleId, payload.preview)
}

const handleResolveSubmit = async () => {
  if (!validateResolveForm()) return
  const payload = buildResolvePayload()
  if (!payload) return

  if (!resolvePreview.value) {
    await handleResolvePreview()
  }

  if (resolvePreview.value && !resolvePreview.value.canApply) {
    ElMessage.error(resolvePreview.value.validationErrors?.[0] || '当前处理方案不可执行')
    return
  }

  resolveSubmitting.value = true
  try {
    await payload.submit()
    ElMessage.success('冲突处理已执行')
    resolveDialogVisible.value = false
    resolvePreview.value = null
    await handleSearch()
  } catch (error: any) {
    const msg = error?.response?.data?.message
    ElMessage.error(Array.isArray(msg) ? msg[0] : msg || '冲突处理失败')
  } finally {
    resolveSubmitting.value = false
  }
}

onMounted(async () => {
  await loadMeta()
  await handleSearch()
})
</script>

<style lang="scss" scoped>
@use '@/styles/variables.scss' as *;

.schedule-dashboard-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.page-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.page-title {
  margin: 0;
  font-size: 28px;
  font-weight: 700;
  color: $color-text-primary;
}

.page-subtitle {
  margin: 8px 0 0;
  color: $color-text-secondary;
}

.page-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.card {
  background: $color-bg-card;
  border: 1px solid $color-border;
  border-radius: $radius-lg;
  box-shadow: $shadow-sm;
}

.filter-card {
  padding: 16px 20px 0;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 16px;
}

.stat-card {
  padding: 18px;
}

.stat-label {
  font-size: 13px;
  color: $color-text-secondary;
}

.stat-value {
  margin-top: 10px;
  font-size: 28px;
  font-weight: 700;
  color: $color-text-primary;
}

.stat-desc {
  margin-top: 8px;
  font-size: 12px;
  color: $color-text-secondary;
  line-height: 1.5;
}

.content-grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(320px, 0.9fr);
  gap: 20px;
}

.main-column,
.side-column {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.panel-card {
  padding: 20px;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.panel-title {
  font-size: 18px;
  font-weight: 700;
  color: $color-text-primary;
}

.panel-subtitle {
  margin-top: 6px;
  font-size: 13px;
  color: $color-text-secondary;
}

.timeline-groups {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.timeline-group {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 12px;
}

.timeline-date {
  padding: 14px 12px;
  border-radius: 16px;
  background: rgba($color-primary, 0.08);
  text-align: center;
}

.timeline-date__day {
  font-size: 20px;
  font-weight: 700;
  color: $color-text-primary;
}

.timeline-date__week {
  margin-top: 4px;
  font-size: 12px;
  color: $color-text-secondary;
}

.timeline-items {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.timeline-item {
  padding: 14px 16px;
  border-radius: 16px;
  border: 1px solid $color-border;
  background: $color-bg-page;
}

.timeline-item.full {
  border-color: rgba(103, 194, 58, 0.35);
}

.timeline-item.warning {
  border-color: rgba(230, 162, 60, 0.35);
}

.timeline-item.danger {
  border-color: rgba(245, 108, 108, 0.45);
}

.timeline-item__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.timeline-item__name {
  font-weight: 600;
  color: $color-text-primary;
}

.timeline-item__time,
.timeline-item__meta {
  font-size: 13px;
  color: $color-text-secondary;
}

.timeline-item__meta,
.timeline-item__tags,
.hotspot-item__stats {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
}

.timeline-empty {
  padding: 18px;
  border-radius: 14px;
  background: $color-bg-page;
  color: $color-text-secondary;
}

.conflict-schedules {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.conflict-schedule {
  color: $color-text-secondary;
}

.resolve-preview {
  margin-top: 16px;
  padding: 14px 16px;
  border-radius: 14px;
  background: $color-bg-page;
  border: 1px solid $color-border;
}

.resolve-preview__title {
  font-weight: 600;
  color: $color-text-primary;
  margin-bottom: 8px;
}

.resolve-preview__line {
  font-size: 13px;
  color: $color-text-secondary;
  line-height: 1.8;
}

.resolve-preview__error {
  margin-top: 8px;
  color: $color-danger;
  font-size: 13px;
}

.hotspot-list,
.rank-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.hotspot-item,
.rank-item {
  padding: 14px 16px;
  border-radius: 14px;
  background: $color-bg-page;
  border: 1px solid $color-border;
}

.hotspot-item__title,
.rank-item__name {
  font-weight: 600;
  color: $color-text-primary;
}

.hotspot-item__meta,
.rank-item__meta {
  margin-top: 6px;
  font-size: 13px;
  color: $color-text-secondary;
}

@media (max-width: 1440px) {
  .stats-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 1080px) {
  .page-header,
  .page-actions {
    flex-direction: column;
    align-items: stretch;
  }

  .content-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .timeline-group {
    grid-template-columns: 1fr;
  }
}
</style>
