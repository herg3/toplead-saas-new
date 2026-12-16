<template>
  <div class="customer-page">
    <div class="page-header">
      <h1 class="page-title">顾客档案</h1>
      <div class="header-actions">
        <input
          ref="customerImportInput"
          type="file"
          accept=".xlsx,.xls,.csv"
          class="hidden-file"
          @change="handleImportChange"
        />
        <el-button :loading="templateDownloading" @click="downloadCustomerTemplate">下载模板</el-button>
        <el-button :loading="exporting" @click="exportCustomerProfiles">导出档案</el-button>
        <el-button type="primary" :loading="importing" @click="openImportPicker">导入档案</el-button>
        <el-date-picker
          v-model="dateRange"
          type="daterange"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          value-format="YYYY-MM-DD"
          @change="handleDateRangeChange"
        />
      </div>
    </div>

    <div class="growth-card card">
      <div class="growth-card__head">
        <div>
          <h3 class="section-title">增长运营</h3>
          <span class="section-subtitle">销售目标、排行榜、分享传播和生日订阅消息记录</span>
        </div>
        <div class="growth-card__actions">
          <el-date-picker
            v-model="growthMonth"
            type="month"
            value-format="YYYY-MM"
            placeholder="选择月份"
            @change="loadGrowthOperations"
          />
          <el-button :loading="birthdaySending" @click="sendBirthdayReminders">生成生日提醒记录</el-button>
        </div>
      </div>

      <div class="growth-metrics">
        <div class="growth-metric">
          <strong>{{ formatMoney(growthTotals.saleAmount) }}</strong>
          <span>本月总业绩</span>
        </div>
        <div class="growth-metric">
          <strong>{{ growthTotals.cardCount }}</strong>
          <span>开卡单数</span>
        </div>
        <div class="growth-metric">
          <strong>{{ shareStats.totals?.shareCount || 0 }}</strong>
          <span>分享次数</span>
        </div>
        <div class="growth-metric">
          <strong>{{ shareStats.totals?.openCount || 0 }}</strong>
          <span>打开次数</span>
        </div>
      </div>

      <el-tabs :model-value="'leaderboard'">
        <el-tab-pane label="排行榜" name="leaderboard">
          <el-table :data="leaderboard" size="small" max-height="260">
            <el-table-column prop="rank" label="排名" width="70" />
            <el-table-column prop="coachName" label="教练" min-width="120" />
            <el-table-column prop="saleAmount" label="业绩" width="110">
              <template #default="{ row }">{{ formatMoney(row.saleAmount) }}</template>
            </el-table-column>
            <el-table-column prop="cardCount" label="单数" width="80" />
            <el-table-column prop="completionRate" label="目标完成" width="110">
              <template #default="{ row }">{{ formatPercent(row.completionRate) }}</template>
            </el-table-column>
            <el-table-column label="目标" width="90">
              <template #default="{ row }">
                <el-button type="primary" link @click="openTargetDialog(row)">设置</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
        <el-tab-pane label="趋势" name="trend">
          <el-table :data="trendList" size="small" max-height="260">
            <el-table-column prop="month" label="月份" width="100" />
            <el-table-column prop="saleAmount" label="销售额" width="120">
              <template #default="{ row }">{{ formatMoney(row.saleAmount) }}</template>
            </el-table-column>
            <el-table-column prop="cardCount" label="单数" width="90" />
            <el-table-column prop="saleAmountMoM" label="销售额环比" width="120">
              <template #default="{ row }">{{ row.saleAmountMoM === null ? '-' : formatPercent(row.saleAmountMoM) }}</template>
            </el-table-column>
            <el-table-column prop="cardCountMoM" label="单数环比" width="120">
              <template #default="{ row }">{{ row.cardCountMoM === null ? '-' : formatPercent(row.cardCountMoM) }}</template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
        <el-tab-pane label="分享统计" name="share">
          <el-table :data="shareStats.list || []" size="small" max-height="260">
            <el-table-column prop="coachName" label="教练" width="110" />
            <el-table-column prop="templateName" label="会员卡" min-width="130" />
            <el-table-column prop="shareCount" label="分享" width="80" />
            <el-table-column prop="openCount" label="打开" width="80" />
            <el-table-column prop="soldCount" label="成交" width="80" />
            <el-table-column prop="conversionRate" label="转化率" width="100">
              <template #default="{ row }">{{ formatPercent(row.conversionRate) }}</template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
        <el-tab-pane label="裂变奖励" name="reward">
          <el-table :data="referralRewards" size="small" max-height="260">
            <el-table-column prop="coachName" label="教练" width="110" />
            <el-table-column prop="customerName" label="顾客" min-width="120">
              <template #default="{ row }">{{ row.customerName || row.customerPhone || '-' }}</template>
            </el-table-column>
            <el-table-column prop="rewardAmount" label="奖励" width="100">
              <template #default="{ row }">{{ formatMoney(row.rewardAmount) }}</template>
            </el-table-column>
            <el-table-column prop="status" label="状态" width="100" />
            <el-table-column label="操作" width="180">
              <template #default="{ row }">
                <el-button
                  v-if="row.status === 'PENDING'"
                  type="primary"
                  link
                  :loading="rewardAuditingId === row.id"
                  @click="auditReward(row, 'APPROVE')"
                >
                  通过
                </el-button>
                <el-button
                  v-if="row.status === 'PENDING'"
                  type="danger"
                  link
                  :loading="rewardAuditingId === row.id"
                  @click="auditReward(row, 'REJECT')"
                >
                  拒绝
                </el-button>
                <el-button
                  v-if="row.status === 'APPROVED'"
                  type="success"
                  link
                  :loading="rewardAuditingId === row.id"
                  @click="auditReward(row, 'SETTLE')"
                >
                  标记已结算
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
        <el-tab-pane label="生日日志" name="birthday">
          <el-table :data="birthdayLogs" size="small" max-height="260">
            <el-table-column prop="coachId" label="教练ID" width="90" />
            <el-table-column prop="customerUserId" label="顾客ID" width="90" />
            <el-table-column prop="bizDate" label="日期" width="120" />
            <el-table-column prop="status" label="状态" width="130" />
            <el-table-column prop="failReason" label="说明" min-width="180" />
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </div>

    <div class="tag-card card">
      <div class="section-header">
        <h3 class="section-title">顾客标签</h3>
        <span class="section-subtitle">用于顾客分层、筛选和运营动作</span>
      </div>
      <div class="tag-card__body">
        <el-tag
          v-for="tag in customerTags"
          :key="tag.id"
          class="tag-chip"
          :color="tag.color || undefined"
          effect="plain"
        >
          {{ tag.groupName ? `${tag.groupName}/` : '' }}{{ tag.name }}
        </el-tag>
        <el-input v-model="newTagName" placeholder="新标签名称" style="width: 180px" @keyup.enter="createCustomerTag" />
        <el-button type="primary" :loading="tagCreating" @click="createCustomerTag">新增标签</el-button>
      </div>
    </div>

    <div class="sales-grid">
      <div v-for="item in salesStats" :key="item.coachId" class="sales-card card">
        <div class="sales-card__head">
          <el-avatar :size="40" :src="item.coachAvatar">{{ item.coachName?.charAt(0) }}</el-avatar>
          <div>
            <div class="sales-card__name">{{ item.coachName }}</div>
            <div class="sales-card__meta">负责 {{ item.responsibleCustomerCount }} 人</div>
          </div>
        </div>
        <div class="sales-card__metrics">
          <div>
            <strong>{{ formatMoney(item.saleAmount) }}</strong>
            <span>开卡业绩</span>
          </div>
          <div>
            <strong>{{ item.cardCount }}</strong>
            <span>开卡单数</span>
          </div>
          <div>
            <strong>{{ formatPercent(item.churnRate) }}</strong>
            <span>流失率</span>
          </div>
        </div>
        <div class="sales-card__footer">
          新客 {{ item.newCustomerCount }} · 续卡 {{ item.renewalCount }} · 风险 {{ item.riskCustomerCount }}
        </div>
      </div>
      <div class="sales-card sales-card--unassigned card">
        <div class="sales-card__head">
          <el-avatar :size="40">无</el-avatar>
          <div>
            <div class="sales-card__name">无归属开卡</div>
            <div class="sales-card__meta">自助购卡或未选择销售教练</div>
          </div>
        </div>
        <div class="sales-card__metrics">
          <div>
            <strong>{{ formatMoney(unassigned.saleAmount) }}</strong>
            <span>金额</span>
          </div>
          <div>
            <strong>{{ unassigned.cardCount }}</strong>
            <span>单数</span>
          </div>
        </div>
      </div>
    </div>

    <div class="table-card card">
      <div class="section-header">
        <h3 class="section-title">无归属开卡明细</h3>
        <span class="section-subtitle">用于补录销售教练，仍可选择保持无归属</span>
      </div>
      <el-table :data="unassignedCards" v-loading="unassignedLoading" size="small">
        <el-table-column label="顾客" min-width="150">
          <template #default="{ row }">
            {{ row.userName || row.userPhone || '-' }}
          </template>
        </el-table-column>
        <el-table-column prop="templateName" label="会员卡" min-width="140" />
        <el-table-column prop="saleAmount" label="金额" width="100">
          <template #default="{ row }">{{ formatMoney(row.saleAmount) }}</template>
        </el-table-column>
        <el-table-column prop="soldAt" label="开卡时间" width="130">
          <template #default="{ row }">{{ formatDate(row.soldAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="130">
          <template #default="{ row }">
            <el-button type="primary" link @click="openAdjustSalesCoach(row)">调整归属</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <div class="filter-card card">
      <el-form :model="queryParams" inline>
        <el-form-item label="关键词">
          <el-input
            v-model="queryParams.keyword"
            clearable
            placeholder="昵称/手机号"
            style="width: 200px"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item label="负责教练">
          <el-select v-model="queryParams.responsibleCoachId" clearable placeholder="全部" style="width: 160px">
            <el-option v-for="coach in coachList" :key="coach.id" :label="coach.name" :value="coach.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="风险">
          <el-select v-model="queryParams.riskStatus" clearable placeholder="全部" style="width: 140px">
            <el-option label="正常" value="NORMAL" />
            <el-option label="风险" value="RISK" />
            <el-option label="流失" value="CHURNED" />
          </el-select>
        </el-form-item>
        <el-form-item label="标签">
          <el-select v-model="queryParams.tagId" clearable placeholder="全部" style="width: 150px">
            <el-option v-for="tag in customerTags" :key="tag.id" :label="tag.name" :value="tag.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="分层">
          <el-select v-model="queryParams.segment" clearable placeholder="全部" style="width: 150px">
            <el-option label="新客" value="NEW" />
            <el-option label="活跃" value="ACTIVE" />
            <el-option label="沉默" value="INACTIVE" />
            <el-option label="流失风险" value="CHURN_RISK" />
            <el-option label="高价值" value="HIGH_VALUE" />
            <el-option label="生日关怀" value="BIRTHDAY" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleSearch">查询</el-button>
          <el-button @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="table-card card">
      <el-table :data="customers" v-loading="loading">
        <el-table-column label="顾客" min-width="180">
          <template #default="{ row }">
            <div class="customer-cell">
              <el-avatar :size="34" :src="row.avatar">{{ row.nickname?.charAt(0) || '顾' }}</el-avatar>
              <div>
                <div class="customer-cell__name">{{ row.nickname || row.phone || '未命名顾客' }}</div>
                <div class="customer-cell__phone">{{ row.phone }}</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="负责教练" width="130">
          <template #default="{ row }">{{ row.responsibleCoachName || '待分配' }}</template>
        </el-table-column>
        <el-table-column label="有效卡" width="100">
          <template #default="{ row }">{{ row.stats?.activeCardCount || 0 }}</template>
        </el-table-column>
        <el-table-column label="累计上课" width="100">
          <template #default="{ row }">{{ row.stats?.completedClassCount || 0 }}</template>
        </el-table-column>
        <el-table-column label="生日" width="130">
          <template #default="{ row }">
            <el-tag v-if="row.birthdayInDays !== null && row.birthdayInDays <= 7" type="warning" size="small">
              {{ row.birthdayInDays === 0 ? '今天' : `${row.birthdayInDays}天后` }}
            </el-tag>
            <span v-else>{{ formatDate(row.birthday) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="风险" min-width="180">
          <template #default="{ row }">
            <div class="risk-tags">
              <el-tag v-if="row.churned" type="danger" size="small">流失</el-tag>
              <el-tag v-for="flag in row.riskFlags || []" :key="flag" type="warning" size="small">
                {{ riskText(flag) }}
              </el-tag>
              <span v-if="!row.churned && !(row.riskFlags || []).length">正常</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="标签" min-width="160">
          <template #default="{ row }">
            <div class="risk-tags">
              <el-tag v-for="tag in row.tags || []" :key="tag.id || tag.name" size="small">
                {{ tag.name || tag }}
              </el-tag>
              <span v-if="!(row.tags || []).length">{{ row.memberTags || '-' }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="最近上课" width="150">
          <template #default="{ row }">{{ formatDateTime(row.stats?.lastClassAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="openDetail(row)">档案</el-button>
            <el-button type="primary" link @click="openTagDialog(row)">标签</el-button>
            <el-button type="primary" link @click="openTransfer(row)">转交</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-wrap">
        <el-pagination
          v-model:current-page="queryParams.page"
          v-model:page-size="queryParams.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="loadCustomers"
          @current-change="loadCustomers"
        />
      </div>
    </div>

    <el-drawer v-model="detailVisible" title="顾客档案" size="620px">
      <div v-if="detail" class="detail-panel">
        <div class="detail-panel__head">
          <el-avatar :size="52" :src="detail.avatar">{{ detail.nickname?.charAt(0) || '顾' }}</el-avatar>
          <div>
            <h3>{{ detail.nickname || detail.phone }}</h3>
            <p>{{ detail.phone }} · {{ detail.responsibleCoachName || '待分配' }}</p>
          </div>
        </div>
        <el-descriptions :column="2" border>
          <el-descriptions-item label="首次开卡">{{ formatDate(detail.firstCardOpenedAt) }}</el-descriptions-item>
          <el-descriptions-item label="最近开卡">{{ formatDate(detail.lastCardOpenedAt) }}</el-descriptions-item>
          <el-descriptions-item label="性格">{{ detail.personality || '-' }}</el-descriptions-item>
          <el-descriptions-item label="上课需求">{{ detail.trainingNeeds || '-' }}</el-descriptions-item>
          <el-descriptions-item label="健身目标">{{ detail.fitnessGoal || '-' }}</el-descriptions-item>
          <el-descriptions-item label="运动基础">{{ detail.sportBase || '-' }}</el-descriptions-item>
          <el-descriptions-item label="伤病禁忌" :span="2">{{ detail.injuryNote || '-' }}</el-descriptions-item>
          <el-descriptions-item label="服务备注" :span="2">{{ detail.serviceNote || '-' }}</el-descriptions-item>
        </el-descriptions>

        <h4>会员卡</h4>
        <el-table :data="detail.memberCards || []" size="small">
          <el-table-column prop="templateName" label="卡名" />
          <el-table-column prop="salesCoachName" label="销售教练">
            <template #default="{ row }">{{ row.salesCoachName || '无归属' }}</template>
          </el-table-column>
          <el-table-column prop="saleAmount" label="金额" width="100">
            <template #default="{ row }">{{ formatMoney(row.saleAmount) }}</template>
          </el-table-column>
          <el-table-column prop="soldAt" label="开卡时间" width="130">
            <template #default="{ row }">{{ formatDate(row.soldAt) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="120">
            <template #default="{ row }">
              <el-button type="primary" link @click="openAdjustSalesCoach(row)">调整归属</el-button>
            </template>
          </el-table-column>
        </el-table>

        <h4>归属历史</h4>
        <el-timeline>
          <el-timeline-item
            v-for="item in detail.assignments || []"
            :key="item.id"
            :timestamp="formatDateTime(item.startedAt)"
          >
            {{ item.coachName }} <el-tag v-if="item.active" size="small">当前</el-tag>
            <span v-if="item.reason"> · {{ item.reason }}</span>
          </el-timeline-item>
        </el-timeline>
      </div>
    </el-drawer>

    <el-dialog v-model="transferVisible" title="转交负责教练" width="420px">
      <el-form :model="transferForm" label-width="90px">
        <el-form-item label="顾客">{{ currentCustomer?.nickname || currentCustomer?.phone }}</el-form-item>
        <el-form-item label="新教练">
          <el-select v-model="transferForm.coachId" placeholder="请选择教练" style="width: 100%">
            <el-option v-for="coach in coachList" :key="coach.id" :label="coach.name" :value="coach.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="转交原因">
          <el-input v-model="transferForm.reason" type="textarea" :rows="3" placeholder="请输入转交原因" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="transferVisible = false">取消</el-button>
        <el-button type="primary" :loading="transferSubmitting" @click="confirmTransfer">确定</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="salesCoachVisible" title="调整销售教练" width="460px">
      <el-form :model="salesCoachForm" label-width="90px">
        <el-form-item label="顾客">{{ currentSalesCard?.userName || detail?.nickname || detail?.phone || '-' }}</el-form-item>
        <el-form-item label="会员卡">{{ currentSalesCard?.templateName || '-' }}</el-form-item>
        <el-form-item label="销售教练">
          <el-select v-model="salesCoachForm.salesCoachId" clearable placeholder="不选择则记为无归属" style="width: 100%">
            <el-option v-for="coach in coachList" :key="coach.id" :label="coach.name" :value="coach.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="调整原因">
          <el-input v-model="salesCoachForm.reason" type="textarea" :rows="3" placeholder="请输入调整原因" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="salesCoachVisible = false">取消</el-button>
        <el-button type="primary" :loading="salesCoachSubmitting" @click="confirmAdjustSalesCoach">确定</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="targetVisible" title="设置销售目标" width="420px">
      <el-form :model="targetForm" label-width="90px">
        <el-form-item label="月份">{{ targetForm.month }}</el-form-item>
        <el-form-item label="教练">{{ targetForm.coachName }}</el-form-item>
        <el-form-item label="目标金额">
          <el-input-number v-model="targetForm.targetAmount" :min="0" :precision="2" style="width: 100%" />
        </el-form-item>
        <el-form-item label="目标单数">
          <el-input-number v-model="targetForm.targetCardCount" :min="0" :precision="0" style="width: 100%" />
        </el-form-item>
        <el-form-item label="目标新客">
          <el-input-number v-model="targetForm.targetNewCustomerCount" :min="0" :precision="0" style="width: 100%" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="targetVisible = false">取消</el-button>
        <el-button type="primary" :loading="targetSubmitting" @click="saveTarget">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="tagVisible" title="设置顾客标签" width="420px">
      <el-form label-width="80px">
        <el-form-item label="顾客">{{ currentCustomer?.nickname || currentCustomer?.phone }}</el-form-item>
        <el-form-item label="标签">
          <el-select v-model="tagForm.tagIds" multiple placeholder="请选择标签" style="width: 100%">
            <el-option v-for="tag in customerTags" :key="tag.id" :label="tag.name" :value="tag.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="tagVisible = false">取消</el-button>
        <el-button type="primary" :loading="tagSubmitting" @click="saveCustomerTags">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { coachApi, coachSalesApi, customerApi, customerTagApi } from '@/api'
import type { Coach } from '@/types'
import type { CoachSalesStat, CustomerProfileItem } from '@/api'

const dateRange = ref<[string, string] | null>(null)
const loading = ref(false)
const importing = ref(false)
const exporting = ref(false)
const templateDownloading = ref(false)
const birthdaySending = ref(false)
const customers = ref<CustomerProfileItem[]>([])
const customerTags = ref<any[]>([])
const leaderboard = ref<any[]>([])
const trendList = ref<any[]>([])
const shareStats = ref<any>({ totals: {}, list: [] })
const referralRewards = ref<any[]>([])
const birthdayLogs = ref<any[]>([])
const unassignedCards = ref<any[]>([])
const total = ref(0)
const unassignedLoading = ref(false)
const coachList = ref<Coach[]>([])
const salesStats = ref<CoachSalesStat[]>([])
const unassigned = reactive({ cardCount: 0, saleAmount: 0 })
const detailVisible = ref(false)
const transferVisible = ref(false)
const salesCoachVisible = ref(false)
const targetVisible = ref(false)
const tagVisible = ref(false)
const salesCoachSubmitting = ref(false)
const transferSubmitting = ref(false)
const targetSubmitting = ref(false)
const tagSubmitting = ref(false)
const tagCreating = ref(false)
const rewardAuditingId = ref<number | null>(null)
const detail = ref<any>(null)
const currentCustomer = ref<CustomerProfileItem | null>(null)
const currentSalesCard = ref<any>(null)
const customerImportInput = ref<HTMLInputElement | null>(null)
const growthMonth = ref('')
const newTagName = ref('')

const queryParams = reactive({
  keyword: '',
  responsibleCoachId: undefined as number | undefined,
  riskStatus: '',
  tagId: undefined as number | undefined,
  segment: '',
  page: 1,
  pageSize: 10,
})

const transferForm = reactive({
  coachId: undefined as number | undefined,
  reason: '',
})

const salesCoachForm = reactive({
  userId: undefined as number | undefined,
  memberCardId: undefined as number | undefined,
  salesCoachId: undefined as number | undefined,
  reason: '',
})

const targetForm = reactive({
  coachId: 0,
  coachName: '',
  month: '',
  targetAmount: 0,
  targetCardCount: 0,
  targetNewCustomerCount: 0,
})

const tagForm = reactive({
  tagIds: [] as number[],
})

const growthTotals = computed(() => leaderboard.value.reduce(
  (sum, item) => ({
    saleAmount: sum.saleAmount + Number(item.saleAmount || 0),
    cardCount: sum.cardCount + Number(item.cardCount || 0),
  }),
  { saleAmount: 0, cardCount: 0 },
))

const getCurrentMonth = () => {
  const now = new Date()
  const month = `${now.getMonth() + 1}`.padStart(2, '0')
  return `${now.getFullYear()}-${month}`
}

const loadCoaches = async () => {
  const res = await coachApi.getList({ page: 1, pageSize: 100 })
  coachList.value = res.list || []
}

const loadSalesStats = async () => {
  const [startDate, endDate] = dateRange.value || []
  const res = await coachSalesApi.getStats({ startDate, endDate })
  salesStats.value = res.list || []
  unassigned.cardCount = res.unassigned?.cardCount || 0
  unassigned.saleAmount = res.unassigned?.saleAmount || 0
}

const loadCustomerTags = async () => {
  customerTags.value = await customerTagApi.getList()
}

const loadGrowthOperations = async () => {
  const [startDate, endDate] = dateRange.value || []
  const month = growthMonth.value || getCurrentMonth()
  const [leaderboardRes, trendRes, shareRes, rewardRes, birthdayRes] = await Promise.allSettled([
    coachSalesApi.getLeaderboard({ month }),
    coachSalesApi.getTrend({ month }),
    coachSalesApi.getShareStats({ startDate, endDate }),
    coachSalesApi.getReferralRewards({ page: 1, pageSize: 20 }),
    coachSalesApi.getBirthdayReminderLogs({ page: 1, pageSize: 20 }),
  ])
  if (leaderboardRes.status === 'fulfilled') leaderboard.value = leaderboardRes.value?.list || []
  if (trendRes.status === 'fulfilled') trendList.value = trendRes.value?.list || []
  if (shareRes.status === 'fulfilled') shareStats.value = shareRes.value || { totals: {}, list: [] }
  if (rewardRes.status === 'fulfilled') referralRewards.value = rewardRes.value?.list || []
  if (birthdayRes.status === 'fulfilled') birthdayLogs.value = birthdayRes.value?.list || []
}

const openImportPicker = () => {
  customerImportInput.value?.click()
}

const loadCustomers = async () => {
  loading.value = true
  try {
    const params = {
      ...queryParams,
      riskStatus: queryParams.riskStatus || undefined,
      tagId: queryParams.tagId || undefined,
      segment: queryParams.segment || undefined,
    }
    const res = await customerApi.getList(params)
    customers.value = res.list || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

const loadUnassignedCards = async () => {
  unassignedLoading.value = true
  try {
    const [startDate, endDate] = dateRange.value || []
    const res = await coachSalesApi.getUnassignedCards({ page: 1, pageSize: 10, startDate, endDate })
    unassignedCards.value = res.list || []
  } finally {
    unassignedLoading.value = false
  }
}

const handleDateRangeChange = () => {
  loadSalesStats()
  loadUnassignedCards()
  loadGrowthOperations()
}

const handleSearch = () => {
  queryParams.page = 1
  loadCustomers()
}

const handleReset = () => {
  queryParams.keyword = ''
  queryParams.responsibleCoachId = undefined
  queryParams.riskStatus = ''
  queryParams.tagId = undefined
  queryParams.segment = ''
  queryParams.page = 1
  loadCustomers()
}

const openDetail = async (row: CustomerProfileItem) => {
  detail.value = await customerApi.getDetail(row.userId)
  detailVisible.value = true
}

const openTransfer = (row: CustomerProfileItem) => {
  currentCustomer.value = row
  transferForm.coachId = row.responsibleCoachId || undefined
  transferForm.reason = ''
  transferVisible.value = true
}

const openTagDialog = (row: CustomerProfileItem) => {
  currentCustomer.value = row
  tagForm.tagIds = Array.isArray((row as any).tags)
    ? (row as any).tags.map((tag: any) => Number(tag.id)).filter(Boolean)
    : []
  tagVisible.value = true
}

const openAdjustSalesCoach = (card: any) => {
  currentSalesCard.value = card
  salesCoachForm.userId = card.userId || detail.value?.userId
  salesCoachForm.memberCardId = card.id
  salesCoachForm.salesCoachId = card.salesCoachId || undefined
  salesCoachForm.reason = ''
  salesCoachVisible.value = true
}

const confirmTransfer = async () => {
  if (!currentCustomer.value || !transferForm.coachId) {
    ElMessage.warning('请选择新教练')
    return
  }
  if (!transferForm.reason.trim()) {
    ElMessage.warning('请填写转交原因')
    return
  }
  transferSubmitting.value = true
  try {
    await customerApi.transferCoach(currentCustomer.value.userId, {
      coachId: transferForm.coachId,
      reason: transferForm.reason.trim(),
    })
    ElMessage.success('已转交负责教练')
    transferVisible.value = false
    await Promise.all([loadCustomers(), loadSalesStats(), loadUnassignedCards()])
  } catch (error) {
    console.error('transfer customer failed', error)
  } finally {
    transferSubmitting.value = false
  }
}

const confirmAdjustSalesCoach = async () => {
  if (!salesCoachForm.userId || !salesCoachForm.memberCardId) return
  if (!salesCoachForm.reason.trim()) {
    ElMessage.warning('请填写调整原因')
    return
  }
  salesCoachSubmitting.value = true
  try {
    await customerApi.adjustSalesCoach(salesCoachForm.userId, {
      memberCardId: salesCoachForm.memberCardId,
      salesCoachId: salesCoachForm.salesCoachId || undefined,
      reason: salesCoachForm.reason.trim(),
    })
    ElMessage.success('已调整销售教练')
    salesCoachVisible.value = false
    if (detailVisible.value && detail.value?.userId === salesCoachForm.userId) {
      detail.value = await customerApi.getDetail(salesCoachForm.userId)
    }
    await Promise.all([loadSalesStats(), loadUnassignedCards()])
  } finally {
    salesCoachSubmitting.value = false
  }
}

const openTargetDialog = (row: any) => {
  const target = row.target || {}
  targetForm.coachId = Number(row.coachId || 0)
  targetForm.coachName = row.coachName || ''
  targetForm.month = growthMonth.value || getCurrentMonth()
  targetForm.targetAmount = Number(target.targetAmount || 0)
  targetForm.targetCardCount = Number(target.targetCardCount || 0)
  targetForm.targetNewCustomerCount = Number(target.targetNewCustomerCount || 0)
  targetVisible.value = true
}

const saveTarget = async () => {
  if (!targetForm.coachId) return
  targetSubmitting.value = true
  try {
    await coachSalesApi.upsertTarget({
      coachId: targetForm.coachId,
      month: targetForm.month,
      targetAmount: Number(targetForm.targetAmount || 0),
      targetCardCount: Number(targetForm.targetCardCount || 0),
      targetNewCustomerCount: Number(targetForm.targetNewCustomerCount || 0),
    })
    ElMessage.success('销售目标已保存')
    targetVisible.value = false
    await loadGrowthOperations()
  } finally {
    targetSubmitting.value = false
  }
}

const createCustomerTag = async () => {
  const name = newTagName.value.trim()
  if (!name) {
    ElMessage.warning('请输入标签名称')
    return
  }
  tagCreating.value = true
  try {
    await customerTagApi.create({ name })
    newTagName.value = ''
    ElMessage.success('标签已创建')
    await loadCustomerTags()
  } catch (error) {
    console.error('create customer tag failed', error)
  } finally {
    tagCreating.value = false
  }
}

const saveCustomerTags = async () => {
  if (!currentCustomer.value) return
  tagSubmitting.value = true
  try {
    await customerApi.assignTags(currentCustomer.value.userId, tagForm.tagIds)
    ElMessage.success('顾客标签已保存')
    tagVisible.value = false
    await loadCustomers()
  } finally {
    tagSubmitting.value = false
  }
}

const auditReward = async (row: any, action: 'APPROVE' | 'REJECT' | 'SETTLE') => {
  const reasonMap = {
    APPROVE: '商家后台审核通过',
    REJECT: '商家后台审核拒绝',
    SETTLE: '商家后台标记已结算',
  }
  rewardAuditingId.value = row.id
  try {
    await coachSalesApi.auditReferralReward(row.id, {
      action,
      rewardAmount: Number(row.rewardAmount || 0),
      reason: reasonMap[action],
    })
    ElMessage.success(action === 'SETTLE' ? '裂变奖励已标记结算' : '裂变奖励已处理')
    await loadGrowthOperations()
  } catch (error) {
    console.error('audit referral reward failed', error)
  } finally {
    rewardAuditingId.value = null
  }
}

const sendBirthdayReminders = async () => {
  birthdaySending.value = true
  try {
    const res = await coachSalesApi.sendBirthdayReminders()
    ElMessage.success(`已生成 ${res?.total || 0} 条生日提醒记录`)
    await loadGrowthOperations()
  } finally {
    birthdaySending.value = false
  }
}

const downloadBlob = (blob: Blob, filename: string) => {
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.URL.revokeObjectURL(url)
}

const downloadCustomerTemplate = async () => {
  templateDownloading.value = true
  try {
    const blob = await customerApi.downloadImportTemplate()
    downloadBlob(blob, 'customer-profile-import-template.xlsx')
  } catch (error) {
    console.error('download customer template failed', error)
  } finally {
    templateDownloading.value = false
  }
}

const exportCustomerProfiles = async () => {
  exporting.value = true
  try {
    const blob = await customerApi.exportCustomers({
      keyword: queryParams.keyword || undefined,
      responsibleCoachId: queryParams.responsibleCoachId || undefined,
      riskStatus: queryParams.riskStatus || undefined,
      tagId: queryParams.tagId || undefined,
      segment: queryParams.segment || undefined,
    })
    downloadBlob(blob, 'customer-profiles.xlsx')
  } finally {
    exporting.value = false
  }
}

const handleImportChange = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  importing.value = true
  try {
    const res = await customerApi.importCustomers(file)
    ElMessage.success(`导入完成：成功 ${res?.success || 0} 条，失败 ${res?.failed || 0} 条`)
    await Promise.all([loadCustomers(), loadCustomerTags()])
  } finally {
    importing.value = false
    input.value = ''
  }
}

const formatMoney = (value?: number) => {
  return `¥${Number(value || 0).toFixed(2)}`
}

const formatPercent = (value?: number) => {
  return `${(Number(value || 0) * 100).toFixed(1)}%`
}

const formatDate = (value?: string | null) => {
  if (!value) return '-'
  return String(value).slice(0, 10)
}

const formatDateTime = (value?: string | null) => {
  if (!value) return '-'
  return String(value).slice(0, 16).replace('T', ' ')
}

const riskText = (flag: string) => {
  const map: Record<string, string> = {
    CARD_EXPIRING: '即将到期',
    LOW_REMAINING_TIMES: '次数不足',
    INACTIVE_14_DAYS: '14天未上课',
    BIRTHDAY_7_DAYS: '生日',
    FOLLOW_UP_DUE: '跟进到期',
  }
  return map[flag] || flag
}

onMounted(async () => {
  growthMonth.value = getCurrentMonth()
  await Promise.all([loadCoaches(), loadCustomerTags(), loadSalesStats(), loadCustomers(), loadUnassignedCards(), loadGrowthOperations()])
})
</script>

<style lang="scss" scoped>
@use '@/styles/variables.scss' as *;

.customer-page {
  display: flex;
  flex-direction: column;
  gap: $spacing-lg;
}

.hidden-file {
  display: none;
}

.growth-card,
.tag-card {
  padding: $spacing-lg;
}

.growth-card {
  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: $spacing-md;
    margin-bottom: $spacing-md;
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: $spacing-sm;
  }
}

.growth-metrics {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: $spacing-sm;
  margin-bottom: $spacing-md;
}

.growth-metric {
  padding: $spacing-md;
  border: 1px solid $color-border;
  border-radius: 6px;
  background: $color-bg-page;

  strong,
  span {
    display: block;
  }

  strong {
    color: $color-text-primary;
    font-size: 18px;
  }

  span {
    margin-top: 4px;
    color: $color-text-secondary;
    font-size: 12px;
  }
}

.tag-card {
  &__body {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: $spacing-sm;
  }
}

.tag-chip {
  color: $color-text-primary;
}

.sales-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: $spacing-md;
}

.sales-card {
  padding: $spacing-lg;

  &__head {
    display: flex;
    align-items: center;
    gap: $spacing-sm;
    margin-bottom: $spacing-md;
  }

  &__name {
    font-weight: 600;
    color: $color-text-primary;
  }

  &__meta,
  &__footer {
    color: $color-text-secondary;
    font-size: 12px;
  }

  &__metrics {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: $spacing-sm;

    div {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    strong {
      color: $color-text-primary;
      font-size: 18px;
    }

    span {
      color: $color-text-secondary;
      font-size: 12px;
    }
  }

  &__footer {
    margin-top: $spacing-md;
  }

  &--unassigned &__metrics {
    grid-template-columns: repeat(2, 1fr);
  }
}

.filter-card,
.table-card {
  padding: $spacing-lg;
}

.section-header {
  display: flex;
  align-items: baseline;
  gap: $spacing-sm;
  margin-bottom: $spacing-md;
}

.section-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: $color-text-primary;
}

.section-subtitle {
  color: $color-text-secondary;
  font-size: 12px;
}

.customer-cell {
  display: flex;
  align-items: center;
  gap: $spacing-sm;

  &__name {
    font-weight: 500;
    color: $color-text-primary;
  }

  &__phone {
    color: $color-text-secondary;
    font-size: 12px;
  }
}

.risk-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.pagination-wrap {
  display: flex;
  justify-content: flex-end;
  margin-top: $spacing-lg;
}

.detail-panel {
  display: flex;
  flex-direction: column;
  gap: $spacing-lg;

  &__head {
    display: flex;
    align-items: center;
    gap: $spacing-md;

    h3 {
      margin: 0 0 4px;
    }

    p {
      margin: 0;
      color: $color-text-secondary;
    }
  }

  h4 {
    margin: $spacing-md 0 0;
  }
}
</style>
