<template>
  <div class="coupon-page">
    <!-- 顶部统计 -->
    <el-row :gutter="16" class="stats-row">
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">规则总数</div>
          <div class="stat-value">{{ rules.length }}</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">已启用</div>
          <div class="stat-value success">{{ rules.filter(r => r.isEnabled).length }}</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">已发放优惠券</div>
          <div class="stat-value">{{ couponStats.total }}</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">待使用</div>
          <div class="stat-value warning">{{ couponStats.unused }}</div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 规则管理 -->
    <el-card shadow="never" class="rule-card">
      <template #header>
        <div class="card-header">
          <span class="card-title">优惠券规则</span>
          <el-button type="primary" @click="openRuleDialog()">
            <el-icon><Plus /></el-icon>
            新建规则
          </el-button>
        </div>
      </template>

      <el-table :data="rules" :loading="loadingRules" stripe>
        <el-table-column prop="name" label="规则名称" min-width="160" />
        <el-table-column prop="type" label="类型" width="140">
          <template #default="{ row }">
            <el-tag :type="getRuleTypeTag(row.type)" size="small">{{ getRuleTypeText(row.type) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="触发条件" min-width="180">
          <template #default="{ row }">
            <span>{{ getTriggerDesc(row) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="优惠内容" min-width="140">
          <template #default="{ row }">
            <span>{{ getCouponDesc(row) }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="validDays" label="有效期" width="100">
          <template #default="{ row }">{{ row.validDays }} 天</template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-switch
              :model-value="row.isEnabled"
              @change="(val) => handleToggleRule(row.id, Boolean(val))"
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openRuleDialog(row)">编辑</el-button>
            <el-button link type="primary" @click="openIssueDialog(row)">发券</el-button>
            <el-button link type="danger" @click="handleDeleteRule(row.id)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 已发放优惠券列表 -->
    <el-card shadow="never" class="list-card">
      <template #header>
        <div class="card-header">
          <span class="card-title">已发放优惠券</span>
          <div class="header-actions">
            <el-select v-model="couponFilter.status" placeholder="筛选状态" clearable style="width:130px" @change="loadCoupons">
              <el-option label="未使用" :value="0" />
              <el-option label="已使用" :value="1" />
              <el-option label="已过期" :value="2" />
            </el-select>
            <el-input v-model="couponFilter.keyword" placeholder="搜索券码/描述" clearable style="width:180px" @clear="loadCoupons" @keyup.enter="loadCoupons">
              <template #append><el-button @click="loadCoupons"><el-icon><Search /></el-icon></el-button></template>
            </el-input>
          </div>
        </div>
      </template>

      <el-table :data="coupons" :loading="loadingCoupons" stripe>
        <el-table-column prop="code" label="券码" width="160" />
        <el-table-column label="用户" width="120">
          <template #default="{ row }">用户 #{{ row.userId }}</template>
        </el-table-column>
        <el-table-column label="类型" width="100">
          <template #default="{ row }">{{ getCouponTypeText(row.type) }}</template>
        </el-table-column>
        <el-table-column label="面值" width="100">
          <template #default="{ row }">{{ formatValue(row) }}</template>
        </el-table-column>
        <el-table-column label="来源规则" min-width="140">
          <template #default="{ row }">{{ row.rule?.name || '手动发放' }}</template>
        </el-table-column>
        <el-table-column label="到期时间" width="120">
          <template #default="{ row }">{{ formatDate(row.expiredAt) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="getCouponStatusTag(row.status)" size="small">{{ getCouponStatusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-wrap">
        <el-pagination
          v-model:current-page="couponPage"
          v-model:page-size="couponPageSize"
          :total="couponTotal"
          :page-sizes="[20, 50, 100]"
          layout="total, sizes, prev, pager, next"
          @change="loadCoupons"
        />
      </div>
    </el-card>

    <!-- 新建/编辑规则弹窗 -->
    <el-dialog
      v-model="ruleDialogVisible"
      :title="editingRule ? '编辑规则' : '新建优惠券规则'"
      width="600px"
    >
      <el-form :model="ruleForm" ref="ruleFormRef" label-width="120px">
        <el-form-item label="规则名称" prop="name" :rules="[{ required: true, message: '请输入规则名称' }]">
          <el-input v-model="ruleForm.name" placeholder="例如：积分兑换券、新客首单券" />
        </el-form-item>

        <el-form-item label="规则类型" prop="type" :rules="[{ required: true }]">
          <el-select v-model="ruleForm.type" style="width:100%">
            <el-option label="积分兑换券" value="POINTS_REDEEM" />
            <el-option label="邀新奖励券" value="INVITE_NEW" />
            <el-option label="首次预约券" value="FIRST_BOOK" />
            <el-option label="里程碑奖励" value="MILESTONE" />
          </el-select>
        </el-form-item>

        <el-form-item label="触发方式">
          <el-select v-model="ruleForm.triggerType" style="width:100%">
            <el-option label="完成预约次数达到" value="booking_count" />
            <el-option label="积分余额达到" value="points_threshold" />
            <el-option label="成功邀请人数达到" value="invite_count" />
            <el-option label="手动触发" value="manual" />
          </el-select>
        </el-form-item>

        <el-form-item label="触发数值" v-if="ruleForm.triggerType !== 'manual'">
          <el-input-number v-model="ruleForm.triggerValue" :min="1" style="width:180px" />
          <span class="form-hint">{{ getTriggerUnit(ruleForm.triggerType) }}</span>
        </el-form-item>

        <el-divider content-position="left">优惠内容</el-divider>

        <el-form-item label="优惠类型">
          <el-radio-group v-model="ruleForm.couponType">
            <el-radio value="discount">折扣券</el-radio>
            <el-radio value="cash_off">满减券</el-radio>
            <el-radio value="free_class">免费课</el-radio>
          </el-radio-group>
        </el-form-item>

        <el-form-item :label="getCouponValueLabel(ruleForm.couponType)">
          <el-input-number v-model="ruleForm.couponValue" :min="0.01" :precision="2" :step="1" style="width:180px" />
          <span class="form-hint">{{ getCouponValueUnit(ruleForm.couponType) }}</span>
        </el-form-item>

        <el-form-item label="最低使用金额" v-if="ruleForm.couponType !== 'free_class'">
          <el-input-number v-model="ruleForm.minOrderAmount" :min="0" :precision="2" style="width:180px" />
          <span class="form-hint">元（0 表示不限）</span>
        </el-form-item>

        <el-form-item label="有效期">
          <el-input-number v-model="ruleForm.validDays" :min="1" :max="365" style="width:140px" />
          <span class="form-hint">天</span>
        </el-form-item>

        <el-form-item label="规则说明">
          <el-input v-model="ruleForm.description" type="textarea" :rows="2" placeholder="规则说明（展示给用户）" />
        </el-form-item>

        <el-form-item label="立即启用">
          <el-switch v-model="ruleForm.isEnabled" />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="ruleDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="savingRule" @click="handleSaveRule">保存</el-button>
      </template>
    </el-dialog>

    <!-- 手动发券弹窗 -->
    <el-dialog v-model="issueDialogVisible" title="手动发放优惠券" width="480px">
      <el-form :model="issueForm" label-width="100px">
        <el-alert type="info" :closable="false" style="margin-bottom:16px">
          <template #default>
            按规则「{{ issuingRule?.name }}」向指定用户发放优惠券
          </template>
        </el-alert>
        <el-form-item label="用户ID">
          <el-input v-model="issueForm.userId" placeholder="输入用户ID" />
        </el-form-item>
        <el-form-item label="备注说明">
          <el-input v-model="issueForm.description" placeholder="优惠券备注" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="issueDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="savingIssue" @click="handleIssue">发放</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search } from '@element-plus/icons-vue'
import { http } from '@/utils/request'

// ==================== 规则 ====================
const rules = ref<any[]>([])
const loadingRules = ref(false)

const loadRules = async () => {
  loadingRules.value = true
  try {
    const data = await http.get('/coupon/rules') as any[]
    rules.value = data || []
  } catch (e) {
    console.error(e)
  } finally {
    loadingRules.value = false
  }
}

const handleToggleRule = async (id: number, isEnabled: boolean) => {
  try {
    await http.put(`/coupon/rules/${id}/toggle`, { isEnabled })
    const rule = rules.value.find(r => r.id === id)
    if (rule) rule.isEnabled = isEnabled
    ElMessage.success(isEnabled ? '已启用' : '已禁用')
  } catch (e) {
    ElMessage.error('操作失败')
  }
}

const handleDeleteRule = async (id: number) => {
  try {
    await ElMessageBox.confirm('确定删除该规则？删除后已发放的优惠券不受影响。', '提示', { type: 'warning' })
    await http.delete(`/coupon/rules/${id}`)
    ElMessage.success('删除成功')
    loadRules()
  } catch (e) {
    if (e !== 'cancel') ElMessage.error('删除失败')
  }
}

// ==================== 规则弹窗 ====================
const ruleDialogVisible = ref(false)
const editingRule = ref<any>(null)
const savingRule = ref(false)
const ruleFormRef = ref()
const ruleForm = reactive({
  name: '',
  type: 'MILESTONE',
  triggerType: 'booking_count',
  triggerValue: 10,
  couponType: 'cash_off',
  couponValue: 20,
  minOrderAmount: 0,
  validDays: 30,
  description: '',
  isEnabled: true,
})

const openRuleDialog = (rule?: any) => {
  editingRule.value = rule || null
  if (rule) {
    Object.assign(ruleForm, {
      name: rule.name,
      type: rule.type,
      triggerType: rule.triggerType,
      triggerValue: rule.triggerValue,
      couponType: rule.couponType,
      couponValue: Number(rule.couponValue),
      minOrderAmount: Number(rule.minOrderAmount || 0),
      validDays: rule.validDays,
      description: rule.description || '',
      isEnabled: rule.isEnabled,
    })
  } else {
    Object.assign(ruleForm, {
      name: '',
      type: 'MILESTONE',
      triggerType: 'booking_count',
      triggerValue: 10,
      couponType: 'cash_off',
      couponValue: 20,
      minOrderAmount: 0,
      validDays: 30,
      description: '',
      isEnabled: true,
    })
  }
  ruleDialogVisible.value = true
}

const handleSaveRule = async () => {
  await ruleFormRef.value?.validate(async (valid: boolean) => {
    if (!valid) return
    savingRule.value = true
    try {
      if (editingRule.value) {
        await http.put(`/coupon/rules/${editingRule.value.id}`, ruleForm)
        ElMessage.success('规则已更新')
      } else {
        await http.post('/coupon/rules', ruleForm)
        ElMessage.success('规则已创建')
      }
      ruleDialogVisible.value = false
      loadRules()
    } catch (e) {
      ElMessage.error('保存失败')
    } finally {
      savingRule.value = false
    }
  })
}

// ==================== 手动发券 ====================
const issueDialogVisible = ref(false)
const issuingRule = ref<any>(null)
const savingIssue = ref(false)
const issueForm = reactive({ userId: '', description: '' })

const openIssueDialog = (rule: any) => {
  issuingRule.value = rule
  issueForm.userId = ''
  issueForm.description = ''
  issueDialogVisible.value = true
}

const handleIssue = async () => {
  if (!issueForm.userId) { ElMessage.warning('请输入用户ID'); return }
  savingIssue.value = true
  try {
    const rule = issuingRule.value
    await http.post('/coupon/issue', {
      userId: +issueForm.userId,
      ruleId: rule.id,
      type: rule.couponType,
      value: rule.couponValue,
      minOrderAmount: rule.minOrderAmount,
      description: issueForm.description || rule.description,
      validDays: rule.validDays,
    })
    ElMessage.success('优惠券发放成功')
    issueDialogVisible.value = false
    loadCoupons()
  } catch (e) {
    ElMessage.error('发放失败')
  } finally {
    savingIssue.value = false
  }
}

// ==================== 优惠券列表 ====================
const coupons = ref<any[]>([])
const loadingCoupons = ref(false)
const couponTotal = ref(0)
const couponPage = ref(1)
const couponPageSize = ref(20)
const couponStats = reactive({ total: 0, unused: 0 })
const couponFilter = reactive({ status: undefined as number | undefined, keyword: '' })

const loadCoupons = async () => {
  loadingCoupons.value = true
  try {
    const params: any = { page: couponPage.value, pageSize: couponPageSize.value }
    if (couponFilter.status !== undefined) params.status = couponFilter.status
    if (couponFilter.keyword) params.keyword = couponFilter.keyword
    const res = await http.get('/coupon/list', params) as any
    coupons.value = res?.list || []
    couponTotal.value = res?.total || 0
    couponStats.total = res?.total || 0
    couponStats.unused = coupons.value.filter((c: any) => c.status === 0).length
  } catch (e) {
    console.error(e)
  } finally {
    loadingCoupons.value = false
  }
}

// ==================== 工具函数 ====================
const getRuleTypeText = (type: string) => ({
  POINTS_REDEEM: '积分兑换', INVITE_NEW: '邀新奖励', FIRST_BOOK: '首次预约', MILESTONE: '里程碑',
}[type] || type)

const getRuleTypeTag = (type: string): 'success' | 'primary' | 'warning' | 'info' => ({
  POINTS_REDEEM: 'success', INVITE_NEW: 'warning', FIRST_BOOK: 'info', MILESTONE: 'primary',
}[type] as 'success' | 'primary' | 'warning' | 'info' || 'info')

const getTriggerDesc = (row: any) => {
  const map: Record<string, string> = {
    booking_count: `完成预约达 ${row.triggerValue} 次`,
    points_threshold: `积分达 ${row.triggerValue} 分`,
    invite_count: `邀请达 ${row.triggerValue} 人`,
    manual: '手动触发',
  }
  return map[row.triggerType] || '-'
}

const getCouponDesc = (row: any) => {
  if (row.couponType === 'discount') return `${row.couponValue} 折`
  if (row.couponType === 'cash_off') return `减 ¥${row.couponValue}`
  if (row.couponType === 'free_class') return `免费 ${row.couponValue} 节课`
  return '-'
}

const getCouponTypeText = (type: string) => ({
  discount: '折扣券', cash_off: '满减券', free_class: '免费课',
}[type] || type)

const formatValue = (row: any) => {
  if (row.type === 'discount') return `${row.value} 折`
  if (row.type === 'cash_off') return `¥${row.value}`
  return `${row.value} 节`
}

const getCouponStatusText = (s: number) => ['未使用', '已使用', '已过期'][s] || '-'
const getCouponStatusTag = (s: number): 'primary' | 'success' | 'info' => (['primary', 'success', 'info'] as const)[s] || 'info'

const getTriggerUnit = (type: string) => ({
  booking_count: '次', points_threshold: '分', invite_count: '人',
}[type] || '')

const getCouponValueLabel = (type: string) => ({
  discount: '折扣比例', cash_off: '抵扣金额', free_class: '免费课时',
}[type] || '面值')

const getCouponValueUnit = (type: string) => ({
  discount: '折（如 8 表示 8 折）', cash_off: '元', free_class: '节',
}[type] || '')

const formatDate = (d: string) => d ? new Date(d).toLocaleDateString() : '-'

// ==================== 初始化 ====================
onMounted(() => {
  loadRules()
  loadCoupons()
})
</script>

<style scoped lang="scss">
.coupon-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.stats-row {
  margin-bottom: 4px;
}

.stat-card {
  text-align: center;
  padding: 4px 0;

  .stat-label {
    font-size: 13px;
    color: #9ca3af;
    margin-bottom: 8px;
  }

  .stat-value {
    font-size: 32px;
    font-weight: 700;
    color: #111827;

    &.success { color: #10b981; }
    &.warning { color: #f59e0b; }
  }
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
}

.header-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

.form-hint {
  margin-left: 10px;
  font-size: 13px;
  color: #9ca3af;
}

.pagination-wrap {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.rule-card, .list-card {
  :deep(.el-card__header) {
    padding: 16px 20px;
    border-bottom: 1px solid #f3f4f6;
  }
}
</style>
