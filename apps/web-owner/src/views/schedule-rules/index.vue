<template>
  <div class="schedule-rules-page">
    <div class="page-header">
      <div>
        <h1 class="page-title">固定排课规则</h1>
        <p class="page-subtitle">创建长期重复排课规则，并管理单次例外。</p>
      </div>
      <el-button type="primary" @click="openCreateRule">新建固定排课规则</el-button>
    </div>

    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-card__label">规则总数</div>
        <div class="stat-card__value">{{ stats.total }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card__label">生效中</div>
        <div class="stat-card__value">{{ stats.active }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card__label">已暂停</div>
        <div class="stat-card__value">{{ stats.paused }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card__label">例外记录</div>
        <div class="stat-card__value">{{ stats.exceptions }}</div>
      </div>
    </div>

    <div class="card">
      <el-form :model="queryParams" inline>
        <el-form-item label="课程">
          <el-select v-model="queryParams.courseId" clearable placeholder="全部课程" style="width: 180px">
            <el-option v-for="item in courseList" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="教练">
          <el-select v-model="queryParams.coachId" clearable placeholder="全部教练" style="width: 180px">
            <el-option v-for="item in coachList" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="queryParams.status" clearable placeholder="全部状态" style="width: 160px">
            <el-option label="生效中" value="ACTIVE" />
            <el-option label="已暂停" value="PAUSED" />
            <el-option label="已结束" value="ENDED" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadRuleList">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="card">
      <div class="section-header">
        <div>
          <div class="section-title">规则列表</div>
          <div class="section-subtitle">查看、编辑、暂停规则，或进入例外管理。</div>
        </div>
      </div>

      <el-table v-loading="loading" :data="ruleList" size="small" empty-text="暂无规则">
        <el-table-column label="规则 / 课程" min-width="220">
          <template #default="{ row }">
            <div class="cell-title">{{ row.name || row.course?.name || `规则 #${row.id}` }}</div>
            <div class="cell-sub">{{ row.course?.name || '-' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="教练 / 资源" min-width="180">
          <template #default="{ row }">
            <div class="cell-title">{{ row.coach?.name || '-' }}</div>
            <div class="cell-sub">{{ row.resource?.name || '未设置资源' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="周期" min-width="180">
          <template #default="{ row }">
            <div class="cell-title">{{ formatWeekdays(row.weekdays) }}</div>
            <div class="cell-sub">{{ row.startTime }} - {{ row.endTime }}</div>
          </template>
        </el-table-column>
        <el-table-column label="日期范围" min-width="180">
          <template #default="{ row }">
            {{ formatDate(row.startDate) }} 至 {{ formatDate(row.endDate) }}
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="getRuleStatusType(row.status)" size="small">
              {{ getRuleStatusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="例外数" width="100">
          <template #default="{ row }">
            {{ row._count?.exceptionRules || 0 }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="340" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="selectRule(row)">查看例外</el-button>
            <el-button link type="primary" @click="openEditRule(row)">编辑</el-button>
            <el-button link type="primary" @click="openCreateException(row)">新增例外</el-button>
            <el-button
              link
              :type="row.status === 'PAUSED' ? 'success' : 'warning'"
              @click="toggleRule(row)"
            >
              {{ row.status === 'PAUSED' ? '恢复' : '暂停' }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-wrap">
        <el-pagination
          background
          layout="prev, pager, next"
          :current-page="queryParams.page"
          :page-size="queryParams.pageSize"
          :total="total"
          @current-change="handlePageChange"
        />
      </div>
    </div>

    <div class="card">
      <div class="section-header">
        <div>
          <div class="section-title">例外记录</div>
          <div class="section-subtitle">
            {{ selectedRule ? `${selectedRule.name || selectedRule.course?.name || `规则 #${selectedRule.id}`}` : '请选择一条规则查看例外' }}
          </div>
        </div>
        <el-button v-if="selectedRule" type="primary" plain @click="openCreateException(selectedRule)">
          新增例外
        </el-button>
      </div>

      <el-table v-loading="exceptionLoading" :data="exceptionList" size="small" empty-text="当前规则暂无例外记录">
        <el-table-column label="日期" width="140">
          <template #default="{ row }">
            {{ formatDate(row.targetDate) }}
          </template>
        </el-table-column>
        <el-table-column label="类型" width="120">
          <template #default="{ row }">
            {{ getExceptionActionText(row.actionType) }}
          </template>
        </el-table-column>
        <el-table-column label="变更内容" min-width="320">
          <template #default="{ row }">
            <div class="cell-title">{{ formatExceptionSummary(row) }}</div>
            <div class="cell-sub">{{ row.reason || '无说明' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag size="small" :type="row.status === 'REVOKED' ? 'info' : 'warning'">
              {{ row.status === 'REVOKED' ? '已撤销' : '生效中' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" :disabled="row.status === 'REVOKED'" @click="openEditException(row)">
              编辑
            </el-button>
            <el-button link type="danger" :disabled="row.status === 'REVOKED'" @click="removeException(row)">
              撤销
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <el-dialog v-model="ruleDialogVisible" :title="ruleDialogMode === 'create' ? '新建固定排课规则' : '编辑固定排课规则'" width="640px">
      <el-form ref="ruleFormRef" :model="ruleForm" :rules="ruleRules" label-width="100px">
        <el-form-item label="规则名称">
          <el-input v-model="ruleForm.name" placeholder="可选，不填则默认使用课程名" />
        </el-form-item>
        <el-form-item label="课程" prop="courseId">
          <el-select v-model="ruleForm.courseId" :disabled="ruleDialogMode === 'edit'" placeholder="请选择课程" style="width: 100%">
            <el-option v-for="item in courseList" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="教练" prop="coachId">
          <el-select v-model="ruleForm.coachId" placeholder="请选择教练" style="width: 100%">
            <el-option v-for="item in coachList" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="资源">
          <el-select v-model="ruleForm.resourceId" clearable placeholder="可选资源" style="width: 100%">
            <el-option v-for="item in resourceList" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="地点">
          <el-input v-model="ruleForm.location" placeholder="请输入上课地点" />
        </el-form-item>
        <template v-if="ruleDialogMode === 'create'">
          <el-form-item label="开始日期" prop="startDate">
            <el-date-picker v-model="ruleForm.startDate" value-format="YYYY-MM-DD" type="date" placeholder="请选择开始日期" style="width: 100%" />
          </el-form-item>
          <el-form-item label="结束日期" prop="endDate">
            <el-date-picker v-model="ruleForm.endDate" value-format="YYYY-MM-DD" type="date" placeholder="请选择结束日期" style="width: 100%" />
          </el-form-item>
          <el-form-item label="重复星期" prop="weekdays">
            <el-checkbox-group v-model="ruleForm.weekdays">
              <el-checkbox v-for="item in weekdayOptions" :key="item.value" :value="item.value">
                {{ item.label }}
              </el-checkbox>
            </el-checkbox-group>
          </el-form-item>
          <el-form-item label="开始时间" prop="startTime">
            <el-time-select v-model="ruleForm.startTime" start="06:00" step="00:30" end="22:00" placeholder="请选择开始时间" style="width: 100%" />
          </el-form-item>
          <el-form-item label="结束时间" prop="endTime">
            <el-time-select v-model="ruleForm.endTime" start="06:30" step="00:30" end="23:00" placeholder="请选择结束时间" style="width: 100%" />
          </el-form-item>
        </template>
        <el-form-item label="人数上限">
          <el-input-number v-model="ruleForm.maxStudents" :min="1" :max="50" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="ruleDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitRule">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="exceptionDialogVisible" :title="exceptionDialogMode === 'create' ? '新增例外' : '编辑例外'" width="620px">
      <el-form ref="exceptionFormRef" :model="exceptionForm" :rules="exceptionRules" label-width="100px">
        <el-form-item label="目标日期" prop="targetDate">
          <el-date-picker v-model="exceptionForm.targetDate" type="date" placeholder="请选择日期" style="width: 100%" />
        </el-form-item>
        <el-form-item label="例外类型" prop="actionType">
          <el-select v-model="exceptionForm.actionType" placeholder="请选择例外类型" style="width: 100%">
            <el-option label="停课" value="CANCEL" />
            <el-option label="调课" value="RESCHEDULE" />
            <el-option label="代课" value="SUBSTITUTE" />
            <el-option label="换资源" value="CHANGE_RESOURCE" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="exceptionForm.actionType === 'SUBSTITUTE'" label="新教练">
          <el-select v-model="exceptionForm.newCoachId" placeholder="请选择教练" style="width: 100%">
            <el-option v-for="item in coachList" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="exceptionForm.actionType === 'CHANGE_RESOURCE'" label="新资源">
          <el-select v-model="exceptionForm.newResourceId" placeholder="请选择资源" style="width: 100%">
            <el-option v-for="item in resourceList" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <template v-if="exceptionForm.actionType === 'RESCHEDULE'">
          <el-form-item label="开始时间">
            <el-time-select v-model="exceptionForm.startTime" start="06:00" step="00:30" end="22:00" placeholder="开始时间" style="width: 100%" />
          </el-form-item>
          <el-form-item label="结束时间">
            <el-time-select v-model="exceptionForm.endTime" start="06:30" step="00:30" end="23:00" placeholder="结束时间" style="width: 100%" />
          </el-form-item>
        </template>
        <el-form-item label="原因">
          <el-input v-model="exceptionForm.reason" type="textarea" :rows="3" placeholder="请输入例外原因" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="exceptionDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitException">
          {{ exceptionDialogMode === 'create' ? '创建例外' : '保存修改' }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import dayjs from 'dayjs'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import type { Coach, Course, ScheduleExceptionRule, ScheduleResource, ScheduleSeriesRule } from '@/types'
import { coachApi, courseApi, scheduleResourceApi, scheduleSeriesRuleApi } from '@/api'

type ExceptionActionType = 'CANCEL' | 'RESCHEDULE' | 'SUBSTITUTE' | 'CHANGE_RESOURCE'
type ExceptionDialogMode = 'create' | 'edit'
type RuleDialogMode = 'create' | 'edit'

const loading = ref(false)
const exceptionLoading = ref(false)
const total = ref(0)

const courseList = ref<Course[]>([])
const coachList = ref<Coach[]>([])
const resourceList = ref<ScheduleResource[]>([])
const ruleList = ref<ScheduleSeriesRule[]>([])
const exceptionList = ref<ScheduleExceptionRule[]>([])
const selectedRule = ref<ScheduleSeriesRule | null>(null)
const editingRule = ref<ScheduleSeriesRule | null>(null)
const editingException = ref<ScheduleExceptionRule | null>(null)

const ruleDialogVisible = ref(false)
const exceptionDialogVisible = ref(false)
const ruleDialogMode = ref<RuleDialogMode>('create')
const exceptionDialogMode = ref<ExceptionDialogMode>('create')

const ruleFormRef = ref<FormInstance>()
const exceptionFormRef = ref<FormInstance>()

const queryParams = reactive({
  courseId: undefined as number | undefined,
  coachId: undefined as number | undefined,
  status: '',
  page: 1,
  pageSize: 12,
})

const ruleForm = reactive({
  id: 0,
  name: '',
  courseId: null as number | null,
  coachId: null as number | null,
  resourceId: null as number | null,
  startDate: '',
  endDate: '',
  weekdays: [] as number[],
  startTime: '09:00',
  endTime: '10:00',
  location: '',
  maxStudents: 10,
})

const exceptionForm = reactive({
  id: 0,
  seriesRuleId: 0,
  scheduleId: null as number | null,
  targetDate: new Date(),
  actionType: 'CANCEL' as ExceptionActionType,
  newCoachId: null as number | null,
  newResourceId: null as number | null,
  startTime: '',
  endTime: '',
  reason: '',
})

const ruleRules: FormRules = {
  courseId: [{ required: true, message: '请选择课程', trigger: 'change' }],
  coachId: [{ required: true, message: '请选择教练', trigger: 'change' }],
  startDate: [{ required: true, message: '请选择开始日期', trigger: 'change' }],
  endDate: [{ required: true, message: '请选择结束日期', trigger: 'change' }],
  weekdays: [{ required: true, message: '请选择重复星期', trigger: 'change' }],
  startTime: [{ required: true, message: '请选择开始时间', trigger: 'change' }],
  endTime: [{ required: true, message: '请选择结束时间', trigger: 'change' }],
}

const exceptionRules: FormRules = {
  targetDate: [{ required: true, message: '请选择目标日期', trigger: 'change' }],
  actionType: [{ required: true, message: '请选择例外类型', trigger: 'change' }],
}

const weekdayOptions = [
  { label: '周一', value: 1 },
  { label: '周二', value: 2 },
  { label: '周三', value: 3 },
  { label: '周四', value: 4 },
  { label: '周五', value: 5 },
  { label: '周六', value: 6 },
  { label: '周日', value: 0 },
]

const stats = computed(() => ({
  total: ruleList.value.length,
  active: ruleList.value.filter((item) => item.status === 'ACTIVE').length,
  paused: ruleList.value.filter((item) => item.status === 'PAUSED').length,
  exceptions: ruleList.value.reduce((sum, item) => sum + Number(item._count?.exceptionRules || 0), 0),
}))

const loadBaseData = async () => {
  const [courseRes, coachRes, resourceRes] = await Promise.all([
    courseApi.getList({ page: 1, pageSize: 100 }),
    coachApi.getList({ page: 1, pageSize: 100 }),
    scheduleResourceApi.getList({ page: 1, pageSize: 100, status: 1 }),
  ])
  courseList.value = courseRes.list || []
  coachList.value = coachRes.list || []
  resourceList.value = resourceRes.list || []
}

const loadRuleList = async () => {
  loading.value = true
  try {
    const res = await scheduleSeriesRuleApi.getList({
      courseId: queryParams.courseId || undefined,
      coachId: queryParams.coachId || undefined,
      status: queryParams.status || undefined,
      page: queryParams.page,
      pageSize: queryParams.pageSize,
    })
    ruleList.value = res.list || []
    total.value = res.total || 0

    if (selectedRule.value) {
      const nextRule = ruleList.value.find((item) => item.id === selectedRule.value?.id) || null
      selectedRule.value = nextRule
      if (nextRule) {
        await loadExceptions(nextRule.id)
      } else {
        exceptionList.value = []
      }
    }
  } catch (error) {
    console.error('加载规则失败:', error)
    ElMessage.error('加载规则失败')
  } finally {
    loading.value = false
  }
}

const loadExceptions = async (ruleId: number) => {
  exceptionLoading.value = true
  try {
    const res = await scheduleSeriesRuleApi.getExceptions(ruleId)
    exceptionList.value = res || []
  } catch (error) {
    console.error('加载例外失败:', error)
    ElMessage.error('加载例外失败')
  } finally {
    exceptionLoading.value = false
  }
}

const resetQuery = () => {
  queryParams.courseId = undefined
  queryParams.coachId = undefined
  queryParams.status = ''
  queryParams.page = 1
  loadRuleList()
}

const handlePageChange = (page: number) => {
  queryParams.page = page
  loadRuleList()
}

const selectRule = async (rule: ScheduleSeriesRule) => {
  selectedRule.value = rule
  await loadExceptions(rule.id)
}

const openCreateRule = () => {
  editingRule.value = null
  ruleDialogMode.value = 'create'
  ruleForm.id = 0
  ruleForm.name = ''
  ruleForm.courseId = null
  ruleForm.coachId = null
  ruleForm.resourceId = null
  ruleForm.startDate = ''
  ruleForm.endDate = ''
  ruleForm.weekdays = []
  ruleForm.startTime = '09:00'
  ruleForm.endTime = '10:00'
  ruleForm.location = ''
  ruleForm.maxStudents = 10
  ruleDialogVisible.value = true
}

const openEditRule = (rule: ScheduleSeriesRule) => {
  editingRule.value = rule
  ruleDialogMode.value = 'edit'
  ruleForm.id = rule.id
  ruleForm.name = rule.name || rowLabel(rule)
  ruleForm.courseId = Number(rule.courseId)
  ruleForm.coachId = Number(rule.coachId)
  ruleForm.resourceId = rule.resourceId ? Number(rule.resourceId) : null
  ruleForm.startDate = formatDate(rule.startDate)
  ruleForm.endDate = formatDate(rule.endDate)
  ruleForm.weekdays = String(rule.weekdays || '')
    .split(',')
    .map((item) => Number(item))
    .filter((item) => Number.isInteger(item))
  ruleForm.startTime = rule.startTime
  ruleForm.endTime = rule.endTime
  ruleForm.location = rule.location || ''
  ruleForm.maxStudents = Number(rule.maxStudents || 10)
  ruleDialogVisible.value = true
}

const submitRule = async () => {
  const valid = await ruleFormRef.value?.validate().catch(() => false)
  if (!valid) return

  try {
    if (ruleDialogMode.value === 'create') {
      await scheduleSeriesRuleApi.create({
        name: ruleForm.name || undefined,
        courseId: Number(ruleForm.courseId),
        coachId: Number(ruleForm.coachId),
        resourceId: ruleForm.resourceId || undefined,
        startDate: ruleForm.startDate,
        endDate: ruleForm.endDate,
        weekdays: ruleForm.weekdays.join(','),
        startTime: ruleForm.startTime,
        endTime: ruleForm.endTime,
        location: ruleForm.location || undefined,
        maxStudents: ruleForm.maxStudents,
      })
      ElMessage.success('固定排课规则创建成功')
    } else if (editingRule.value) {
      await scheduleSeriesRuleApi.update(editingRule.value.id, {
        name: ruleForm.name,
        coachId: ruleForm.coachId || undefined,
        resourceId: ruleForm.resourceId || undefined,
        location: ruleForm.location || undefined,
        maxStudents: ruleForm.maxStudents,
      })
      ElMessage.success('规则更新成功')
    }

    ruleDialogVisible.value = false
    await loadRuleList()
  } catch (error: any) {
    const msg = error?.response?.data?.message
    ElMessage.error(Array.isArray(msg) ? msg[0] : msg || '规则保存失败')
  }
}

const toggleRule = async (rule: ScheduleSeriesRule) => {
  const isPaused = rule.status === 'PAUSED'
  await ElMessageBox.confirm(`确认${isPaused ? '恢复' : '暂停'}该规则吗？`, '提示', { type: 'warning' })
  try {
    if (isPaused) {
      await scheduleSeriesRuleApi.resume(rule.id)
    } else {
      await scheduleSeriesRuleApi.pause(rule.id)
    }
    ElMessage.success(`${isPaused ? '恢复' : '暂停'}成功`)
    await loadRuleList()
  } catch (error: any) {
    const msg = error?.response?.data?.message
    ElMessage.error(Array.isArray(msg) ? msg[0] : msg || '操作失败')
  }
}

const openCreateException = (rule: ScheduleSeriesRule) => {
  selectedRule.value = rule
  editingException.value = null
  exceptionDialogMode.value = 'create'
  exceptionForm.id = 0
  exceptionForm.seriesRuleId = rule.id
  exceptionForm.scheduleId = null
  exceptionForm.targetDate = normalizeDate(rule.startDate) || new Date()
  exceptionForm.actionType = 'CANCEL'
  exceptionForm.newCoachId = null
  exceptionForm.newResourceId = null
  exceptionForm.startTime = rule.startTime
  exceptionForm.endTime = rule.endTime
  exceptionForm.reason = ''
  exceptionDialogVisible.value = true
}

const openEditException = (item: ScheduleExceptionRule) => {
  if (!selectedRule.value) return
  editingException.value = item
  exceptionDialogMode.value = 'edit'
  exceptionForm.id = item.id
  exceptionForm.seriesRuleId = selectedRule.value.id
  exceptionForm.scheduleId = item.scheduleId ? Number(item.scheduleId) : null
  exceptionForm.targetDate = normalizeDate(item.targetDate) || new Date()
  exceptionForm.actionType = item.actionType as ExceptionActionType
  exceptionForm.newCoachId = item.newCoachId ? Number(item.newCoachId) : null
  exceptionForm.newResourceId = item.newResourceId ? Number(item.newResourceId) : null
  exceptionForm.startTime = item.newStartTime ? dayjs(item.newStartTime).format('HH:mm') : selectedRule.value.startTime
  exceptionForm.endTime = item.newEndTime ? dayjs(item.newEndTime).format('HH:mm') : selectedRule.value.endTime
  exceptionForm.reason = item.reason || ''
  exceptionDialogVisible.value = true
}

const submitException = async () => {
  const valid = await exceptionFormRef.value?.validate().catch(() => false)
  if (!valid || !selectedRule.value) return

  const targetDate = formatDateValue(exceptionForm.targetDate)
  if (!targetDate) {
    ElMessage.error('请选择目标日期')
    return
  }

  const payload = {
    seriesRuleId: selectedRule.value.id,
    scheduleId: exceptionForm.scheduleId || undefined,
    targetDate,
    actionType: exceptionForm.actionType,
    newCoachId: exceptionForm.newCoachId || undefined,
    newResourceId: exceptionForm.newResourceId || undefined,
    newStartTime: exceptionForm.actionType === 'RESCHEDULE' ? buildLocalDateTime(targetDate, exceptionForm.startTime) : undefined,
    newEndTime: exceptionForm.actionType === 'RESCHEDULE' ? buildLocalDateTime(targetDate, exceptionForm.endTime) : undefined,
    reason: exceptionForm.reason || undefined,
  }

  try {
    if (exceptionDialogMode.value === 'edit' && editingException.value) {
      await scheduleSeriesRuleApi.updateException(editingException.value.id, {
        actionType: payload.actionType,
        newCoachId: payload.newCoachId,
        newResourceId: payload.newResourceId,
        newStartTime: payload.newStartTime,
        newEndTime: payload.newEndTime,
        reason: payload.reason,
      })
    } else {
      await scheduleSeriesRuleApi.createException(payload)
    }
    exceptionDialogVisible.value = false
    ElMessage.success(exceptionDialogMode.value === 'create' ? '例外创建成功' : '例外更新成功')
    await loadRuleList()
    await loadExceptions(selectedRule.value.id)
  } catch (error: any) {
    const msg = error?.response?.data?.message
    ElMessage.error(Array.isArray(msg) ? msg[0] : msg || '例外保存失败')
  }
}

const removeException = async (item: ScheduleExceptionRule) => {
  await ElMessageBox.confirm('确认撤销该例外吗？', '提示', { type: 'warning' })
  try {
    await scheduleSeriesRuleApi.removeException(item.id)
    ElMessage.success('例外已撤销')
    await loadRuleList()
    if (selectedRule.value) {
      await loadExceptions(selectedRule.value.id)
    }
  } catch (error: any) {
    const msg = error?.response?.data?.message
    ElMessage.error(Array.isArray(msg) ? msg[0] : msg || '撤销失败')
  }
}

const formatWeekdays = (value: string) => {
  if (!value) return '未设置'
  return value
    .split(',')
    .map((item) => Number(item))
    .map((day) => weekdayOptions.find((option) => option.value === day)?.label || '')
    .filter(Boolean)
    .join('、') || '未设置'
}

const getRuleStatusType = (value: string) => {
  const map: Record<string, 'success' | 'warning' | 'info' | 'danger'> = {
    ACTIVE: 'success',
    PAUSED: 'warning',
    ENDED: 'info',
  }
  return map[value] || 'info'
}

const getRuleStatusText = (value: string) => {
  const map: Record<string, string> = {
    ACTIVE: '生效中',
    PAUSED: '已暂停',
    ENDED: '已结束',
  }
  return map[value] || value
}

const getExceptionActionText = (value: string) => {
  const map: Record<string, string> = {
    CANCEL: '停课',
    RESCHEDULE: '调课',
    SUBSTITUTE: '代课',
    CHANGE_RESOURCE: '换资源',
  }
  return map[value] || value
}

const formatExceptionSummary = (item: ScheduleExceptionRule) => {
  const parts: string[] = []
  if (item.newStartTime && item.newEndTime) {
    parts.push(`${dayjs(item.newStartTime).format('HH:mm')} - ${dayjs(item.newEndTime).format('HH:mm')}`)
  }
  if (item.newCoach?.name) {
    parts.push(`教练：${item.newCoach.name}`)
  }
  if (item.newResource?.name) {
    parts.push(`资源：${item.newResource.name}`)
  }
  return parts.length ? `${getExceptionActionText(item.actionType)} / ${parts.join(' / ')}` : getExceptionActionText(item.actionType)
}

const normalizeDate = (value?: string) => {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const formatDate = (value?: string) => {
  if (!value) return '-'
  return dayjs(value).format('YYYY-MM-DD')
}

const formatDateValue = (value: string | Date) => {
  if (!value) return ''
  return dayjs(value).format('YYYY-MM-DD')
}

const buildLocalDateTime = (date: string, time: string) => {
  if (!date || !time) return undefined
  return `${date}T${time}:00`
}

const rowLabel = (rule: ScheduleSeriesRule) => rule.course?.name || `规则 #${rule.id}`

onMounted(async () => {
  await loadBaseData()
  await loadRuleList()
})
</script>

<style scoped>
.schedule-rules-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.page-title {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
}

.page-subtitle {
  margin: 6px 0 0;
  color: #6b7280;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.stat-card,
.card {
  padding: 20px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06);
}

.stat-card__label {
  color: #6b7280;
  font-size: 13px;
}

.stat-card__value {
  margin-top: 10px;
  font-size: 28px;
  font-weight: 700;
  color: #111827;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
  color: #111827;
}

.section-subtitle {
  margin-top: 4px;
  color: #6b7280;
  font-size: 13px;
}

.cell-title {
  color: #111827;
  font-weight: 500;
}

.cell-sub {
  margin-top: 4px;
  color: #6b7280;
  font-size: 12px;
}

.pagination-wrap {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

@media (max-width: 1200px) {
  .stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
