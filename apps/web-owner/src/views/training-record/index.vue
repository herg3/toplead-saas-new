<template>
  <div class="training-record-page">
    <div class="page-header">
      <div>
        <h2>训练档案</h2>
        <p>查看会员训练记录、教练备注、训练图片，并处理异常内容。</p>
      </div>
      <div class="header-actions">
        <el-input
          v-model="filters.keyword"
          placeholder="搜索课程/会员"
          clearable
          style="width: 220px"
          @clear="loadRecords"
          @keyup.enter="loadRecords"
        >
          <template #append>
            <el-button @click="loadRecords"><el-icon><Search /></el-icon></el-button>
          </template>
        </el-input>
      </div>
    </div>

    <el-card shadow="never">
      <el-table :data="records" v-loading="loading" stripe>
        <el-table-column label="课程" min-width="180">
          <template #default="{ row }">
            <div class="strong">{{ row.courseName }}</div>
            <div class="muted">{{ formatDateTime(row.trainedAt) }}</div>
          </template>
        </el-table-column>
        <el-table-column label="会员" min-width="150">
          <template #default="{ row }">
            <div>{{ row.user?.nickname || row.user?.phone || `用户 ${row.userId}` }}</div>
            <div class="muted">{{ row.user?.phone || '-' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="教练" min-width="120">
          <template #default="{ row }">{{ row.coach?.name || '-' }}</template>
        </el-table-column>
        <el-table-column label="来源" width="100">
          <template #default="{ row }">
            <el-tag :type="row.source === 'MANUAL' ? 'warning' : 'success'">
              {{ row.source === 'MANUAL' ? '手动' : '课程' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="图片" width="90">
          <template #default="{ row }">{{ row.imageCount || 0 }} 张</template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.status === 'ACTIVE' ? 'success' : 'info'">
              {{ row.status === 'ACTIVE' ? '正常' : '已归档' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="170" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="openDetail(row.id)">查看/编辑</el-button>
            <el-button type="danger" link @click="archiveRecord(row)">归档</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination">
        <el-pagination
          v-model:current-page="page"
          :page-size="pageSize"
          layout="total, prev, pager, next"
          :total="total"
          @current-change="loadRecords"
        />
      </div>
    </el-card>

    <el-dialog v-model="detailVisible" title="训练档案详情" width="820px">
      <template v-if="detail">
        <div class="detail-summary">
          <div>
            <div class="strong">{{ detail.courseName }}</div>
            <div class="muted">{{ formatDateTime(detail.trainedAt) }} / {{ detail.location || '未填写地点' }}</div>
          </div>
          <el-tag>{{ detail.source === 'MANUAL' ? '会员手动新增' : '课程生成' }}</el-tag>
        </div>

        <el-form label-width="90px">
          <el-form-item label="会员笔记">
            <el-input v-model="detailForm.memberNote" type="textarea" :rows="4" maxlength="1000" show-word-limit />
          </el-form-item>
          <el-form-item label="教练备注">
            <el-input v-model="detailForm.coachNote" type="textarea" :rows="4" maxlength="1000" show-word-limit />
          </el-form-item>
        </el-form>

        <div v-if="detail.images?.length" class="image-grid">
          <div v-for="image in detail.images" :key="image.id" class="image-item">
            <el-image :src="image.imageUrl" :preview-src-list="[image.imageUrl]" fit="cover" />
            <div class="image-item__meta">
              <span>{{ image.uploaderRole === 'COACH' ? '教练' : '会员' }}</span>
              <el-button type="danger" link @click="deleteImage(image.id)">删除</el-button>
            </div>
          </div>
        </div>
        <el-empty v-else description="暂无训练图片" />
      </template>

      <template #footer>
        <el-button @click="detailVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveDetail">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Search } from '@element-plus/icons-vue'
import { trainingRecordApi, type TrainingRecordItem } from '@/api'

const loading = ref(false)
const saving = ref(false)
const detailVisible = ref(false)
const records = ref<TrainingRecordItem[]>([])
const detail = ref<TrainingRecordItem | null>(null)
const total = ref(0)
const page = ref(1)
const pageSize = 20
const filters = reactive({ keyword: '' })
const detailForm = reactive({ memberNote: '', coachNote: '' })

const loadRecords = async () => {
  loading.value = true
  try {
    const data = await trainingRecordApi.getList({
      page: page.value,
      pageSize,
      keyword: filters.keyword || undefined,
    })
    records.value = data.list || []
    total.value = data.total || 0
  } catch (error) {
    console.error('加载训练档案失败:', error)
    ElMessage.error('加载训练档案失败')
  } finally {
    loading.value = false
  }
}

const openDetail = async (id: number) => {
  try {
    detail.value = await trainingRecordApi.getDetail(id)
    detailForm.memberNote = detail.value.memberNote || ''
    detailForm.coachNote = detail.value.coachNote || ''
    detailVisible.value = true
  } catch (error) {
    console.error('加载训练档案详情失败:', error)
    ElMessage.error('加载训练档案详情失败')
  }
}

const saveDetail = async () => {
  if (!detail.value) return
  saving.value = true
  try {
    detail.value = await trainingRecordApi.update(detail.value.id, {
      memberNote: detailForm.memberNote,
      coachNote: detailForm.coachNote,
    })
    ElMessage.success('训练档案已保存')
    await loadRecords()
  } catch (error) {
    console.error('保存训练档案失败:', error)
    ElMessage.error('保存训练档案失败')
  } finally {
    saving.value = false
  }
}

const archiveRecord = async (row: TrainingRecordItem) => {
  try {
    await ElMessageBox.confirm(`确定归档「${row.courseName}」训练档案吗？`, '归档确认', { type: 'warning' })
    await trainingRecordApi.archive(row.id)
    ElMessage.success('训练档案已归档')
    await loadRecords()
  } catch (error: any) {
    if (error !== 'cancel') ElMessage.error('归档训练档案失败')
  }
}

const deleteImage = async (imageId: number) => {
  if (!detail.value) return
  try {
    await ElMessageBox.confirm('确定删除这张训练图片吗？', '删除确认', { type: 'warning' })
    await trainingRecordApi.deleteImage(detail.value.id, imageId)
    await openDetail(detail.value.id)
    await loadRecords()
    ElMessage.success('图片已删除')
  } catch (error: any) {
    if (error !== 'cancel') ElMessage.error('删除图片失败')
  }
}

const formatDateTime = (value?: string | null) => {
  if (!value) return '-'
  return new Date(value).toLocaleString()
}

onMounted(loadRecords)
</script>

<style scoped lang="scss">
.training-record-page {
  padding: 20px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;

  h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    color: #111827;
  }

  p {
    margin: 6px 0 0;
    font-size: 13px;
    color: #6b7280;
  }
}

.header-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

.strong {
  font-weight: 600;
  color: #111827;
}

.muted {
  color: #9ca3af;
  font-size: 12px;
}

.pagination {
  margin-top: 18px;
  display: flex;
  justify-content: flex-end;
}

.detail-summary {
  margin-bottom: 18px;
  padding: 14px 16px;
  border-radius: 10px;
  background: #f8fafc;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.image-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
}

.image-item {
  border: 1px solid #ebeef5;
  border-radius: 10px;
  overflow: hidden;
  background: #fff;

  .el-image {
    width: 100%;
    height: 120px;
    display: block;
  }
}

.image-item__meta {
  padding: 8px 10px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  color: #6b7280;
}
</style>
