<template>
  <div class="course-group-page">
    <div class="page-header">
      <div>
        <h2>拼团管理</h2>
        <p>配置课程拼团规则，查看拼团进度和处理异常场次。</p>
      </div>
      <div class="header-actions">
        <el-button :icon="Refresh" @click="handleRefresh">刷新</el-button>
        <el-button type="primary" :icon="Plus" @click="openRuleDialog()">新增规则</el-button>
      </div>
    </div>

    <div class="stats-grid">
      <div class="stat-panel">
        <span class="stat-label">规则总数</span>
        <strong>{{ rules.length }}</strong>
      </div>
      <div class="stat-panel">
        <span class="stat-label">已启用</span>
        <strong class="success">{{ activeRuleCount }}</strong>
      </div>
      <div class="stat-panel">
        <span class="stat-label">进行中拼团</span>
        <strong class="warning">{{ pendingSessionCount }}</strong>
      </div>
      <div class="stat-panel">
        <span class="stat-label">已成团</span>
        <strong>{{ successSessionCount }}</strong>
      </div>
    </div>

    <el-tabs v-model="activeTab" class="content-tabs" @tab-change="handleTabChange">
      <el-tab-pane label="拼团规则" name="rules">
        <section class="table-panel">
          <div class="toolbar">
            <div class="filters">
              <el-select v-model="ruleFilter.courseId" clearable filterable :loading="coursesLoading" placeholder="筛选课程" class="filter-control" @change="loadRules">
                <el-option v-for="course in courseOptions" :key="course.id" :label="course.name" :value="course.id" />
              </el-select>
              <el-select v-model="ruleFilter.status" clearable placeholder="规则状态" class="filter-control" @change="loadRules">
                <el-option label="已启用" value="ACTIVE" />
                <el-option label="已停用" value="DISABLED" />
              </el-select>
            </div>
            <el-button :icon="Search" @click="loadRules">查询</el-button>
          </div>

          <el-table v-loading="rulesLoading" :data="rules" stripe empty-text="暂无拼团规则">
            <el-table-column label="课程" min-width="180">
              <template #default="{ row }">
                <div class="course-cell">
                  <span>{{ row.course?.name || getCourseName(row.courseId) }}</span>
                  <small>原价 {{ formatMoney(row.course?.price ?? getCoursePrice(row.courseId)) }}</small>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="拼团价" width="120">
              <template #default="{ row }">{{ formatMoney(getRulePrice(row)) }}</template>
            </el-table-column>
            <el-table-column prop="requiredParticipants" label="成团人数" width="100">
              <template #default="{ row }">{{ row.requiredParticipants }} 人</template>
            </el-table-column>
            <el-table-column prop="validMinutes" label="有效期" width="120">
              <template #default="{ row }">{{ formatMinutes(row.validMinutes) }}</template>
            </el-table-column>
            <el-table-column label="最大成团数" width="120">
              <template #default="{ row }">{{ row.maxGroups || '不限' }}</template>
            </el-table-column>
            <el-table-column label="剩余名额" width="120">
              <template #default="{ row }">{{ formatRemainingGroups(row) }}</template>
            </el-table-column>
            <el-table-column label="状态" width="110">
              <template #default="{ row }">
                <el-switch
                  :model-value="row.status"
                  active-value="ACTIVE"
                  inactive-value="DISABLED"
                  :loading="statusUpdatingId === row.id"
                  @change="(value) => handleToggleRuleStatus(row, value as RuleStatus)"
                />
              </template>
            </el-table-column>
            <el-table-column label="操作" width="100" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openRuleDialog(row)">编辑</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>
      </el-tab-pane>

      <el-tab-pane label="拼团记录" name="sessions">
        <section class="table-panel">
          <div class="toolbar">
            <div class="filters">
              <el-select v-model="sessionFilter.courseId" clearable filterable :loading="coursesLoading" placeholder="筛选课程" class="filter-control" @change="loadSessions">
                <el-option v-for="course in courseOptions" :key="course.id" :label="course.name" :value="course.id" />
              </el-select>
              <el-select v-model="sessionFilter.status" clearable placeholder="拼团状态" class="filter-control" @change="loadSessions">
                <el-option label="进行中" value="PENDING" />
                <el-option label="已成团" value="SUCCESS" />
                <el-option label="未成团" value="FAILED" />
                <el-option label="已取消" value="CANCELLED" />
              </el-select>
            </div>
            <el-button :icon="Search" @click="loadSessions">查询</el-button>
          </div>

          <el-table v-loading="sessionsLoading" :data="sessions" stripe empty-text="暂无拼团记录">
            <el-table-column label="课程" min-width="180">
              <template #default="{ row }">{{ row.courseName || getCourseName(row.courseId) }}</template>
            </el-table-column>
            <el-table-column label="拼团价" width="120">
              <template #default="{ row }">{{ formatMoney(getSessionPrice(row)) }}</template>
            </el-table-column>
            <el-table-column label="人数进度" width="130">
              <template #default="{ row }">
                {{ row.paidCount || 0 }} / {{ row.requiredParticipants || 0 }} 人
              </template>
            </el-table-column>
            <el-table-column label="剩余人数" width="100">
              <template #default="{ row }">{{ row.remainingCount ?? 0 }} 人</template>
            </el-table-column>
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag :type="getSessionStatusTag(row.status)" size="small">{{ getSessionStatusText(row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="创建时间" width="170">
              <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
            </el-table-column>
            <el-table-column label="到期时间" width="170">
              <template #default="{ row }">{{ formatDateTime(row.expiresAt) }}</template>
            </el-table-column>
            <el-table-column label="参与用户" min-width="180">
              <template #default="{ row }">
                <span v-if="!row.participants?.length" class="muted-text">暂无</span>
                <el-tag
                  v-for="participant in row.participants"
                  v-else
                  :key="participant.id"
                  size="small"
                  class="participant-tag"
                  :type="participant.status === 'PAID' ? 'success' : 'info'"
                >
                  {{ participant.user?.nickname || `用户 #${participant.userId}` }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="100" fixed="right">
              <template #default="{ row }">
                <el-button
                  v-if="row.status === 'PENDING'"
                  link
                  type="danger"
                  :loading="cancellingSessionId === row.id"
                  @click="handleCancelSession(row)"
                >
                  取消
                </el-button>
                <span v-else class="muted-text">-</span>
              </template>
            </el-table-column>
          </el-table>
        </section>
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="ruleDialogVisible" :title="editingRule ? '编辑拼团规则' : '新增拼团规则'" width="560px" @closed="resetRuleForm">
      <el-form ref="ruleFormRef" :model="ruleForm" :rules="ruleFormRules" label-width="110px">
        <el-form-item label="课程" prop="courseId">
          <el-select v-model="ruleForm.courseId" filterable :loading="coursesLoading" placeholder="请选择课程" style="width: 100%">
            <el-option v-for="course in courseOptions" :key="course.id" :label="course.name" :value="course.id">
              <span>{{ course.name }}</span>
              <span class="option-price">{{ formatMoney(course.price) }}</span>
            </el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="拼团价" prop="groupPriceYuan">
          <el-input-number v-model="ruleForm.groupPriceYuan" :min="0" :precision="2" :step="1" style="width: 180px" />
          <span class="form-hint">元</span>
        </el-form-item>
        <el-form-item label="成团人数" prop="requiredParticipants">
          <el-input-number v-model="ruleForm.requiredParticipants" :min="2" :max="100" style="width: 180px" />
          <span class="form-hint">人</span>
        </el-form-item>
        <el-form-item label="有效期" prop="validMinutes">
          <el-input-number v-model="ruleForm.validMinutes" :min="1" :max="43200" :step="30" style="width: 180px" />
          <span class="form-hint">分钟</span>
        </el-form-item>
        <el-form-item label="最大成团数" prop="maxGroups">
          <el-input-number v-model="ruleForm.maxGroups" :min="1" :max="9999" style="width: 180px" />
          <span class="form-hint">不填表示不限</span>
        </el-form-item>
        <el-form-item label="状态" prop="status">
          <el-radio-group v-model="ruleForm.status">
            <el-radio value="ACTIVE">启用</el-radio>
            <el-radio value="DISABLED">停用</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="ruleDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="ruleSaving" @click="handleSaveRule">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus, Refresh, Search } from '@element-plus/icons-vue'
import {
  courseApi,
  courseGroupApi,
  type CourseGroupRuleItem,
  type CourseGroupSessionItem,
} from '@/api'
import type { Course, PageResult } from '@/types'

type RuleStatus = 'ACTIVE' | 'DISABLED'
type SessionStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED'

type RuleForm = {
  courseId?: number
  groupPriceYuan: number
  requiredParticipants: number
  validMinutes: number
  maxGroups?: number
  status: RuleStatus
}

const activeTab = ref<'rules' | 'sessions'>('rules')
const courses = ref<Course[]>([])
const rules = ref<CourseGroupRuleItem[]>([])
const sessions = ref<CourseGroupSessionItem[]>([])
const rulesLoading = ref(false)
const sessionsLoading = ref(false)
const coursesLoading = ref(false)
const ruleSaving = ref(false)
const statusUpdatingId = ref<number | null>(null)
const cancellingSessionId = ref<number | null>(null)
const ruleDialogVisible = ref(false)
const editingRule = ref<CourseGroupRuleItem | null>(null)
const ruleFormRef = ref<FormInstance>()

const ruleFilter = reactive<{ courseId?: number; status?: RuleStatus | '' }>({
  courseId: undefined,
  status: '',
})

const sessionFilter = reactive<{ courseId?: number; status?: SessionStatus | '' }>({
  courseId: undefined,
  status: '',
})

const ruleForm = reactive<RuleForm>({
  courseId: undefined,
  groupPriceYuan: 0,
  requiredParticipants: 2,
  validMinutes: 120,
  maxGroups: undefined,
  status: 'ACTIVE',
})

const courseOptions = computed(() => courses.value.filter((course) => isActiveCourse(course)))
const selectedCourse = computed(() => courseOptions.value.find((course) => course.id === ruleForm.courseId))
const activeRuleCount = computed(() => rules.value.filter((rule) => rule.status === 'ACTIVE').length)
const pendingSessionCount = computed(() => sessions.value.filter((session) => session.status === 'PENDING').length)
const successSessionCount = computed(() => sessions.value.filter((session) => session.status === 'SUCCESS').length)

const validateGroupPrice = (_rule: unknown, value: number, callback: (error?: Error) => void) => {
  const price = Number(value)
  if (Number.isNaN(price) || price < 0) {
    callback(new Error('拼团价不能小于 0'))
    return
  }

  const coursePrice = Number(selectedCourse.value?.price || 0)
  if (coursePrice > 0 && price > coursePrice) {
    callback(new Error(`拼团价不能高于课程原价 ${formatMoney(coursePrice)}`))
    return
  }

  callback()
}

const validateMaxGroups = (_rule: unknown, value: number | undefined, callback: (error?: Error) => void) => {
  if (value === undefined || value === null) {
    callback()
    return
  }

  if (!Number.isInteger(Number(value)) || Number(value) < 1) {
    callback(new Error('最大成团数不填或至少为 1'))
    return
  }

  callback()
}

const ruleFormRules: FormRules = {
  courseId: [{ required: true, message: '请选择课程', trigger: 'change' }],
  groupPriceYuan: [{ validator: validateGroupPrice, trigger: 'blur' }],
  requiredParticipants: [{ required: true, type: 'number', min: 2, message: '成团人数不能少于 2 人', trigger: 'blur' }],
  validMinutes: [{ required: true, type: 'number', min: 1, message: '有效期必须大于 0', trigger: 'blur' }],
  maxGroups: [{ validator: validateMaxGroups, trigger: 'blur' }],
  status: [{ required: true, message: '请选择状态', trigger: 'change' }],
}

const buildQuery = <T extends Record<string, unknown>>(source: T) => {
  const query: Record<string, unknown> = {}
  Object.entries(source).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query[key] = value
  })
  return query
}

const isActiveCourse = (course: Course) => course.status === 1 || course.status === 'ACTIVE'

const normalizeCourseList = (data: PageResult<Course> | Course[] | any): Course[] => {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.list)) return data.list
  return []
}

const loadCourses = async () => {
  coursesLoading.value = true
  try {
    const data = await courseApi.getList({ page: 1, pageSize: 100, status: 1 })
    courses.value = normalizeCourseList(data)
  } catch (error) {
    courses.value = []
    ElMessage.error('加载课程列表失败')
  } finally {
    coursesLoading.value = false
  }
}

const loadRules = async () => {
  rulesLoading.value = true
  try {
    const data = await courseGroupApi.getRules(buildQuery(ruleFilter))
    rules.value = Array.isArray(data) ? data : []
  } catch (error) {
    rules.value = []
    ElMessage.error('加载拼团规则失败')
  } finally {
    rulesLoading.value = false
  }
}

const loadSessions = async () => {
  sessionsLoading.value = true
  try {
    const data = await courseGroupApi.getSessions(buildQuery(sessionFilter))
    sessions.value = Array.isArray(data) ? data : []
  } catch (error) {
    sessions.value = []
    ElMessage.error('加载拼团记录失败')
  } finally {
    sessionsLoading.value = false
  }
}

const handleTabChange = (name: string | number) => {
  if (name === 'sessions') loadSessions()
}

const handleRefresh = async () => {
  await Promise.all([loadCourses(), loadRules(), activeTab.value === 'sessions' ? loadSessions() : Promise.resolve()])
}

const resetRuleForm = () => {
  editingRule.value = null
  Object.assign(ruleForm, {
    courseId: undefined,
    groupPriceYuan: 0,
    requiredParticipants: 2,
    validMinutes: 120,
    maxGroups: undefined,
    status: 'ACTIVE',
  })
  ruleFormRef.value?.clearValidate()
}

const openRuleDialog = (rule?: CourseGroupRuleItem) => {
  if (rule) {
    editingRule.value = rule
    Object.assign(ruleForm, {
      courseId: rule.courseId,
      groupPriceYuan: getRulePrice(rule),
      requiredParticipants: Number(rule.requiredParticipants || 2),
      validMinutes: Number(rule.validMinutes || 120),
      maxGroups: rule.maxGroups ?? undefined,
      status: rule.status,
    })
  } else {
    resetRuleForm()
  }

  ruleDialogVisible.value = true
  nextTick(() => ruleFormRef.value?.clearValidate())
}

const buildRulePayload = () => ({
  courseId: Number(ruleForm.courseId),
  groupPriceCents: yuanToCents(ruleForm.groupPriceYuan),
  requiredParticipants: Number(ruleForm.requiredParticipants),
  validMinutes: Number(ruleForm.validMinutes),
  maxGroups: ruleForm.maxGroups ? Number(ruleForm.maxGroups) : null,
  status: ruleForm.status,
})

const handleSaveRule = async () => {
  const valid = await ruleFormRef.value?.validate().catch(() => false)
  if (!valid) return

  ruleSaving.value = true
  try {
    const payload = buildRulePayload()
    if (editingRule.value) {
      await courseGroupApi.updateRule(editingRule.value.id, payload)
      ElMessage.success('拼团规则已更新')
    } else {
      await courseGroupApi.createRule(payload)
      ElMessage.success('拼团规则已创建')
    }
    ruleDialogVisible.value = false
    await loadRules()
  } catch (error: any) {
    const message = error?.response?.data?.message
    ElMessage.error(Array.isArray(message) ? message[0] : message || '保存拼团规则失败')
  } finally {
    ruleSaving.value = false
  }
}

const handleToggleRuleStatus = async (rule: CourseGroupRuleItem, status: RuleStatus) => {
  statusUpdatingId.value = rule.id
  try {
    await courseGroupApi.updateRuleStatus(rule.id, status)
    ElMessage.success(status === 'ACTIVE' ? '拼团规则已启用' : '拼团规则已停用')
    await loadRules()
  } catch (error: any) {
    const message = error?.response?.data?.message
    ElMessage.error(Array.isArray(message) ? message[0] : message || '更新规则状态失败')
    await loadRules()
  } finally {
    statusUpdatingId.value = null
  }
}

const handleCancelSession = async (session: CourseGroupSessionItem) => {
  try {
    const { value } = await ElMessageBox.prompt('请输入取消原因（可选）', '取消拼团', {
      confirmButtonText: '确认取消',
      cancelButtonText: '返回',
      inputPlaceholder: '例如：商家手动取消',
    })
    cancellingSessionId.value = session.id
    await courseGroupApi.cancelSession(session.id, value || undefined)
    ElMessage.success('拼团已取消')
    await loadSessions()
  } catch (error: any) {
    if (error === 'cancel' || error === 'close') return
    const message = error?.response?.data?.message
    ElMessage.error(Array.isArray(message) ? message[0] : message || '取消拼团失败')
  } finally {
    cancellingSessionId.value = null
  }
}

const getCourseName = (courseId: number) => courseOptions.value.find((course) => course.id === courseId)?.name || `课程 #${courseId}`
const getCoursePrice = (courseId: number) => Number(courseOptions.value.find((course) => course.id === courseId)?.price || 0)
const yuanToCents = (value: number) => Math.round(Number(value || 0) * 100)
const centsToYuan = (value: number) => Number(value || 0) / 100
const getRulePrice = (rule: CourseGroupRuleItem) => Number(rule.groupPrice ?? centsToYuan(rule.groupPriceCents))
const getSessionPrice = (session: CourseGroupSessionItem) => Number(session.groupPrice ?? centsToYuan(session.groupPriceCents))

const formatMoney = (value: number | string | null | undefined) => {
  const amount = Number(value || 0)
  return `￥${amount.toFixed(2)}`
}

const formatMinutes = (minutes: number) => {
  const value = Number(minutes || 0)
  if (value >= 1440 && value % 1440 === 0) return `${value / 1440} 天`
  if (value >= 60 && value % 60 === 0) return `${value / 60} 小时`
  return `${value} 分钟`
}

const formatDateTime = (value?: string | null) => {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleString('zh-CN', { hour12: false })
}

const formatRemainingGroups = (rule: CourseGroupRuleItem) => {
  if (rule.remainingGroups === null || rule.remainingGroups === undefined) return '不限'
  return rule.remainingGroups
}

const getSessionStatusText = (status: SessionStatus) => {
  const map: Record<SessionStatus, string> = {
    PENDING: '进行中',
    SUCCESS: '已成团',
    FAILED: '未成团',
    CANCELLED: '已取消',
  }
  return map[status] || status
}

const getSessionStatusTag = (status: SessionStatus) => {
  const map: Record<SessionStatus, 'primary' | 'success' | 'warning' | 'info' | 'danger'> = {
    PENDING: 'warning',
    SUCCESS: 'success',
    FAILED: 'danger',
    CANCELLED: 'info',
  }
  return map[status] || 'info'
}

onMounted(async () => {
  await Promise.all([loadCourses(), loadRules(), loadSessions()])
})
</script>

<style scoped lang="scss">
.course-group-page {
  padding: 24px;

  .page-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 16px;

    h2 {
      margin: 0;
      color: #303133;
      font-size: 22px;
      font-weight: 600;
    }

    p {
      margin: 8px 0 0;
      color: #909399;
      font-size: 14px;
    }
  }

  .header-actions,
  .toolbar,
  .filters {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .stats-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
    margin-bottom: 16px;
  }

  .stat-panel,
  .table-panel {
    border: 1px solid #ebeef5;
    background: #fff;
  }

  .stat-panel {
    min-height: 82px;
    padding: 16px;
    border-radius: 6px;

    .stat-label {
      display: block;
      color: #909399;
      font-size: 13px;
      margin-bottom: 10px;
    }

    strong {
      color: #303133;
      font-size: 26px;
      font-weight: 600;
    }

    .success {
      color: #67c23a;
    }

    .warning {
      color: #e6a23c;
    }
  }

  .content-tabs {
    background: #fff;
    border: 1px solid #ebeef5;
    border-radius: 6px;
    padding: 16px 16px 20px;
  }

  .table-panel {
    border-radius: 4px;
  }

  .toolbar {
    justify-content: space-between;
    padding: 16px;
    border-bottom: 1px solid #ebeef5;
  }

  .filter-control {
    width: 180px;
  }

  .course-cell {
    display: flex;
    flex-direction: column;
    gap: 4px;

    small {
      color: #909399;
    }
  }

  .participant-tag {
    margin-right: 6px;
    margin-bottom: 4px;
  }

  .muted-text,
  .form-hint {
    color: #909399;
    font-size: 13px;
  }

  .form-hint {
    margin-left: 8px;
  }

  .option-price {
    float: right;
    color: #909399;
    font-size: 13px;
  }
}

@media (max-width: 960px) {
  .course-group-page {
    padding: 16px;

    .page-header,
    .toolbar {
      flex-direction: column;
      align-items: stretch;
    }

    .header-actions,
    .filters {
      flex-wrap: wrap;
    }

    .stats-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .filter-control {
      width: 100%;
    }
  }
}
</style>
