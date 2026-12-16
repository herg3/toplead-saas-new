<template>
  <div class="feedback-page">
    <!-- 顶部统计 -->
    <el-row :gutter="16" class="stats-row">
      <el-col :span="6" v-for="(item, key) in statMap" :key="key">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">{{ item.label }}</div>
          <div class="stat-value" :class="item.color">{{ stats[key] ?? '-' }}</div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 反馈列表 -->
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span class="card-title">用户反馈</span>
          <div class="header-actions">
            <el-select v-model="filter.status" placeholder="全部状态" clearable style="width:130px" @change="loadFeedbacks">
              <el-option label="待处理" :value="0" />
              <el-option label="处理中" :value="1" />
              <el-option label="已处理" :value="2" />
            </el-select>
            <el-select v-model="filter.type" placeholder="全部类型" clearable style="width:130px" @change="loadFeedbacks">
              <el-option label="建议" value="suggestion" />
              <el-option label="BUG" value="bug" />
              <el-option label="投诉" value="complaint" />
              <el-option label="其他" value="other" />
            </el-select>
            <el-input
              v-model="filter.keyword"
              placeholder="搜索反馈内容"
              clearable
              style="width:200px"
              @clear="loadFeedbacks"
              @keyup.enter="loadFeedbacks"
            >
              <template #append><el-button @click="loadFeedbacks"><el-icon><Search /></el-icon></el-button></template>
            </el-input>
          </div>
        </div>
      </template>

      <el-table :data="feedbacks" :loading="loading" stripe @row-click="openDetail">
        <el-table-column label="用户" width="120">
          <template #default="{ row }">
            <span>{{ row.user?.name || row.user?.phone || `用户#${row.userId}` }}</span>
          </template>
        </el-table-column>
        <el-table-column label="类型" width="90">
          <template #default="{ row }">
            <el-tag :type="getTypeTag(row.type)" size="small">{{ getTypeText(row.type) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="content" label="反馈内容" min-width="240" show-overflow-tooltip />
        <el-table-column label="联系方式" width="140" prop="contact">
          <template #default="{ row }">{{ row.contact || '—' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="getStatusTag(row.status)" size="small">{{ getStatusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="提交时间" width="120">
          <template #default="{ row }">{{ formatDate(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click.stop="openDetail(row)">查看/回复</el-button>
            <el-button v-if="row.status === 0" link type="warning" @click.stop="handleSetProcessing(row.id)">处理中</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-wrap">
        <el-pagination
          v-model:current-page="page"
          v-model:page-size="pageSize"
          :total="total"
          :page-sizes="[20, 50]"
          layout="total, sizes, prev, pager, next"
          @change="loadFeedbacks"
        />
      </div>
    </el-card>

    <!-- 详情/回复弹窗 -->
    <el-dialog v-model="detailVisible" title="反馈详情" width="600px">
      <div v-if="currentItem" class="feedback-detail">
        <div class="detail-meta">
          <div class="meta-row">
            <span class="meta-key">用户：</span>
            <span>{{ currentItem.user?.name || currentItem.user?.phone || `用户#${currentItem.userId}` }}</span>
          </div>
          <div class="meta-row">
            <span class="meta-key">类型：</span>
            <el-tag :type="getTypeTag(currentItem.type)" size="small">{{ getTypeText(currentItem.type) }}</el-tag>
          </div>
          <div class="meta-row" v-if="currentItem.contact">
            <span class="meta-key">联系：</span>
            <span>{{ currentItem.contact }}</span>
          </div>
          <div class="meta-row">
            <span class="meta-key">时间：</span>
            <span>{{ formatDateFull(currentItem.createdAt) }}</span>
          </div>
        </div>

        <div class="detail-content">
          <div class="content-label">反馈内容</div>
          <div class="content-text">{{ currentItem.content }}</div>
        </div>

        <div class="detail-reply" v-if="currentItem.reply">
          <div class="content-label">已回复</div>
          <div class="content-text reply-text">{{ currentItem.reply }}</div>
          <div class="reply-time">回复时间：{{ formatDateFull(currentItem.repliedAt) }}</div>
        </div>

        <el-divider v-if="currentItem.status !== 2" />

        <div v-if="currentItem.status !== 2" class="reply-form">
          <div class="content-label">回复用户</div>
          <el-input
            v-model="replyText"
            type="textarea"
            :rows="4"
            placeholder="输入回复内容..."
          />
        </div>
      </div>

      <template #footer>
        <el-button @click="detailVisible = false">关闭</el-button>
        <el-button
          v-if="currentItem?.status !== 2"
          type="primary"
          :loading="replying"
          @click="handleReply"
        >
          提交回复
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Search } from '@element-plus/icons-vue'
import { http } from '@/utils/request'

// ==================== 统计 ====================
const statMap = {
  total: { label: '总反馈数', color: '' },
  pending: { label: '待处理', color: 'danger' },
  processing: { label: '处理中', color: 'warning' },
  done: { label: '已处理', color: 'success' },
} as const

type StatKey = keyof typeof statMap
const stats = reactive<Record<StatKey, number>>({ total: 0, pending: 0, processing: 0, done: 0 })

const loadStats = async () => {
  try {
    const res = await http.get('/feedback/stats') as any
    Object.assign(stats, res)
  } catch (e) {}
}

// ==================== 列表 ====================
const feedbacks = ref<any[]>([])
const loading = ref(false)
const total = ref(0)
const page = ref(1)
const pageSize = ref(20)
const filter = reactive({ status: undefined as number | undefined, type: '', keyword: '' })

const loadFeedbacks = async () => {
  loading.value = true
  try {
    const params: any = { page: page.value, pageSize: pageSize.value }
    if (filter.status !== undefined) params.status = filter.status
    if (filter.type) params.type = filter.type
    if (filter.keyword) params.keyword = filter.keyword
    const res = await http.get('/feedback', params) as any
    feedbacks.value = res?.list || []
    total.value = res?.total || 0
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
}

const handleSetProcessing = async (id: number) => {
  try {
    await http.put(`/feedback/${id}/status`, { status: 1 })
    ElMessage.success('已标记为处理中')
    loadFeedbacks()
    loadStats()
  } catch (e) {
    ElMessage.error('操作失败')
  }
}

// ==================== 详情与回复 ====================
const detailVisible = ref(false)
const currentItem = ref<any>(null)
const replyText = ref('')
const replying = ref(false)

const openDetail = async (row: any) => {
  try {
    const res = await http.get(`/feedback/${row.id}`) as any
    currentItem.value = res
    replyText.value = ''
    detailVisible.value = true
  } catch (e) {
    ElMessage.error('加载详情失败')
  }
}

const handleReply = async () => {
  if (!replyText.value.trim()) { ElMessage.warning('请输入回复内容'); return }
  replying.value = true
  try {
    await http.post(`/feedback/${currentItem.value.id}/reply`, { reply: replyText.value })
    ElMessage.success('回复成功')
    detailVisible.value = false
    loadFeedbacks()
    loadStats()
  } catch (e) {
    ElMessage.error('回复失败')
  } finally {
    replying.value = false
  }
}

// ==================== 工具函数 ====================
const getTypeText = (type: string) => ({ suggestion: '建议', bug: 'BUG', complaint: '投诉', other: '其他' }[type] || type)
const getTypeTag = (type: string): 'success' | 'warning' | 'danger' | 'info' =>
  ({ suggestion: 'success', bug: 'danger', complaint: 'warning', other: 'info' }[type] as 'success' | 'warning' | 'danger' | 'info' || 'info')
const getStatusText = (s: number) => ['待处理', '处理中', '已处理'][s] || '-'
const getStatusTag = (s: number): 'warning' | 'primary' | 'success' => (['warning', 'primary', 'success'] as const)[s] || 'primary'
const formatDate = (d: string) => d ? new Date(d).toLocaleDateString() : '-'
const formatDateFull = (d: string) => d ? new Date(d).toLocaleString() : '-'

onMounted(() => {
  loadFeedbacks()
  loadStats()
})
</script>

<style scoped lang="scss">
.feedback-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.stats-row {
  margin-bottom: 4px;
}

.stat-card {
  text-align: center;

  .stat-label {
    font-size: 13px;
    color: #9ca3af;
    margin-bottom: 8px;
  }

  .stat-value {
    font-size: 32px;
    font-weight: 700;
    color: #111827;

    &.danger { color: #ef4444; }
    &.warning { color: #f59e0b; }
    &.success { color: #10b981; }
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
}

.pagination-wrap {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

// 详情弹窗
.feedback-detail {
  .detail-meta {
    background: #f9fafb;
    border-radius: 8px;
    padding: 16px;
    margin-bottom: 16px;

    .meta-row {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;

      &:last-child { margin-bottom: 0; }

      .meta-key {
        color: #6b7280;
        font-size: 13px;
        min-width: 60px;
      }
    }
  }

  .detail-content, .detail-reply, .reply-form {
    margin-bottom: 16px;

    .content-label {
      font-size: 13px;
      font-weight: 600;
      color: #374151;
      margin-bottom: 8px;
    }

    .content-text {
      background: #fff;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 12px 16px;
      font-size: 14px;
      color: #374151;
      line-height: 1.6;
      white-space: pre-wrap;
    }

    .reply-text {
      background: #f0fdf4;
      border-color: #bbf7d0;
    }

    .reply-time {
      font-size: 12px;
      color: #9ca3af;
      margin-top: 6px;
    }
  }
}

:deep(.el-table__row) {
  cursor: pointer;
}
</style>
