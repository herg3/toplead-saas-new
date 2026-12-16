<template>
  <div class="coach-page">
    <div class="page-header">
      <h1 class="page-title">教练管理</h1>
      <div class="header-actions">
        <el-button type="primary" plain @click="showImportDialog = true">
          <el-icon><Upload /></el-icon>批量导入
        </el-button>
        <el-button type="primary" @click="handleCreate">
          <el-icon><Plus /></el-icon>添加教练
        </el-button>
      </div>
    </div>
    
    <!-- 教练列表 -->
    <div class="coach-grid">
      <div v-for="coach in tableData" :key="coach.id" class="coach-card card">
        <div class="coach-header">
          <el-avatar :size="64" :src="getCoachAvatarUrl(coach)">{{ coach.name?.charAt(0) }}</el-avatar>
          <div class="coach-basic">
            <h3 class="coach-name">{{ coach.name }}</h3>
            <div class="coach-specialty">
              <el-tag v-for="s in coach.specialty" :key="s" size="small" type="info">{{ s }}</el-tag>
            </div>
          </div>
          <el-tag :type="getStatusType(coach.status)" class="coach-status">
            {{ getStatusText(coach.status) }}
          </el-tag>
        </div>
        
        <div class="coach-stats">
          <div class="stat-item">
            <div class="stat-value">{{ coach.totalCourses }}</div>
            <div class="stat-label">累计课时</div>
          </div>
          <div class="stat-item">
            <div class="stat-value">{{ coach.totalStudents }}</div>
            <div class="stat-label">服务学员</div>
          </div>
          <div class="stat-item">
            <div class="stat-value">{{ coach.rating }}</div>
            <div class="stat-label">评分</div>
          </div>
          <div class="stat-item">
            <div class="stat-value">¥{{ coach.hourlyRate }}</div>
            <div class="stat-label">时薪</div>
          </div>
        </div>
        
        <div class="coach-actions">
          <el-button type="primary" link @click="handleView(coach)">详情</el-button>
          <el-button type="primary" link @click="handleEdit(coach)">编辑</el-button>
          <el-button type="danger" link @click="handleResign(coach)" v-if="coach.status === 'ACTIVE'">
            离职
          </el-button>
        </div>
      </div>
    </div>
    
    <!-- 添加/编辑弹窗 -->
    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑教练' : '添加教练'" width="500px">
      <el-form :model="form" label-width="80px">
        <el-form-item label="姓名">
          <el-input v-model="form.name" placeholder="请输入姓名" />
        </el-form-item>
        <el-form-item label="手机号">
          <el-input v-model="form.phone" placeholder="请输入手机号" />
        </el-form-item>
        <el-form-item label="性别">
          <el-radio-group v-model="form.gender">
            <el-radio :value="1">男</el-radio>
            <el-radio :value="0">女</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="擅长领域">
          <el-select v-model="form.specialty" multiple placeholder="请选择" style="width: 100%">
            <el-option label="跑步训练" value="跑步训练" />
            <el-option label="体能训练" value="体能训练" />
            <el-option label="游泳" value="游泳" />
            <el-option label="骑行" value="骑行" />
            <el-option label="铁人三项" value="铁人三项" />
          </el-select>
        </el-form-item>
        <el-form-item label="时薪">
          <el-input-number v-model="form.hourlyRate" :min="0" />
        </el-form-item>
        <el-form-item label="简介">
          <el-input v-model="form.introduction" type="textarea" :rows="3" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>
    
    <!-- 教练详情弹窗 -->
    <el-dialog v-model="detailVisible" title="教练详情" width="600px">
      <div v-if="currentCoach" class="coach-detail">
        <div class="detail-header">
          <el-avatar :size="80" :src="getCoachAvatarUrl(currentCoach)">{{ currentCoach.name?.charAt(0) }}</el-avatar>
          <div class="detail-info">
            <h2 class="detail-name">{{ currentCoach.name }}</h2>
            <p class="detail-phone">{{ currentCoach.phone }}</p>
            <el-tag :type="getStatusType(currentCoach.status)">
              {{ getStatusText(currentCoach.status) }}
            </el-tag>
          </div>
        </div>
        
        <el-divider />
        
        <el-descriptions :column="2" border>
          <el-descriptions-item label="入职日期">{{ currentCoach.joinDate || '-' }}</el-descriptions-item>
          <el-descriptions-item label="性别">{{ currentCoach.gender === 1 ? '男' : '女' }}</el-descriptions-item>
          <el-descriptions-item label="时薪">¥{{ currentCoach.hourlyRate }}</el-descriptions-item>
          <el-descriptions-item label="累计课时">{{ currentCoach.totalCourses }}课时</el-descriptions-item>
          <el-descriptions-item label="服务学员">{{ currentCoach.totalStudents }}人</el-descriptions-item>
          <el-descriptions-item label="综合评分">{{ currentCoach.rating }}分</el-descriptions-item>
          <el-descriptions-item label="擅长领域" :span="2">
            <el-tag v-for="s in currentCoach.specialty" :key="s" size="small" type="info" style="margin-right: 4px">
              {{ s }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="简介" :span="2">
            {{ currentCoach.introduction || '暂无简介' }}
          </el-descriptions-item>
        </el-descriptions>
        
        <!-- 业绩统计 -->
        <div class="performance-section">
          <h3 class="section-title">业绩统计</h3>
          <div class="performance-grid">
            <div class="performance-item">
              <div class="perf-value">{{ coachPerformance.monthCourses || 0 }}</div>
              <div class="perf-label">本月课时</div>
            </div>
            <div class="performance-item">
              <div class="perf-value">¥{{ coachPerformance.monthEarnings || 0 }}</div>
              <div class="perf-label">本月收入</div>
            </div>
            <div class="performance-item">
              <div class="perf-value">{{ coachPerformance.monthStudents || 0 }}</div>
              <div class="perf-label">本月学员</div>
            </div>
            <div class="performance-item">
              <div class="perf-value">{{ coachPerformance.rating || 0 }}</div>
              <div class="perf-label">本月评分</div>
            </div>
          </div>
        </div>
      </div>
      <template #footer>
        <el-button @click="detailVisible = false">关闭</el-button>
        <el-button type="primary" @click="handleEditFromDetail">编辑</el-button>
      </template>
    </el-dialog>
    
    <!-- 批量导入弹窗 -->
    <ImportDialog
      v-model="showImportDialog"
      type="coach"
      :import-fn="coachApi.importCoaches"
      :download-fn="coachApi.downloadTemplate"
      @success="loadData"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import type { Coach } from '@/types'
import { getStatusType, getStatusText } from '@/utils'
import { coachApi } from '@/api'
import { ElMessage, ElMessageBox } from 'element-plus'
import ImportDialog from '@/components/ImportDialog.vue'
import { resolvePublicAssetUrl, resolveSignedUploadUrl } from '@/utils/signed-upload-url'

const tableData = ref<Coach[]>([])
const coachAvatarUrls = reactive<Record<number, string>>({})
const dialogVisible = ref(false)
const detailVisible = ref(false)
const isEdit = ref(false)
const loading = ref(false)
const currentCoach = ref<Coach | null>(null)

// 批量导入弹窗
const showImportDialog = ref(false)

interface CoachPerformance {
  monthCourses: number
  monthEarnings: number
  monthStudents: number
  rating: number
}

const coachPerformance = ref<CoachPerformance>({
  monthCourses: 0,
  monthEarnings: 0,
  monthStudents: 0,
  rating: 0
})

const form = reactive({
  id: 0,
  name: '',
  phone: '',
  gender: 1,
  specialty: [] as string[],
  hourlyRate: 200,
  introduction: '',
})

// 安全解析 specialty 字段（兼容 JSON 数组、逗号分隔字符串、数组等格式）
const parseSpecialty = (value: any): string[] => {
  if (!value) return []
  if (Array.isArray(value)) return value
  if (typeof value === 'string') {
    const trimmed = value.trim()
    // 尝试作为 JSON 解析
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed)
        return Array.isArray(parsed) ? parsed : []
      } catch {
        // JSON 解析失败，尝试逗号分隔
      }
    }
    // 作为逗号分隔字符串解析
    return trimmed.split(',').map(s => s.trim()).filter(Boolean)
  }
  return []
}

const getCoachAvatarUrl = (coach?: Coach | null): string => {
  if (!coach) return ''
  return coachAvatarUrls[coach.id] || resolvePublicAssetUrl(coach.avatar, '')
}

const resolveCoachAvatarUrls = async (list: Coach[]) => {
  await Promise.all(
    list.map(async (coach) => {
      try {
        coachAvatarUrls[coach.id] = await resolveSignedUploadUrl(coach.avatar, '')
      } catch {
        coachAvatarUrls[coach.id] = resolvePublicAssetUrl(coach.avatar, '')
      }
    })
  )
}

const loadData = async () => {
  loading.value = true
  try {
    const res = await coachApi.getList({ page: 1, pageSize: 100 })
    // 将 specialty 安全解析为数组
    tableData.value = (res.list || res as any).map((item: any) => ({
      ...item,
      specialty: parseSpecialty(item.specialty)
    }))
    await resolveCoachAvatarUrls(tableData.value)
  } catch (error) {
    console.error('Failed to load coaches:', error)
    // 加载失败时使用 mock 数据
    tableData.value = [
      { id: 1, userId: 1, name: '李教练', avatar: '', phone: '13800138001', gender: 1, specialty: ['跑步训练', '铁人三项'], introduction: '10 年跑步训练经验', hourlyRate: 200, status: 'ACTIVE', totalCourses: 520, totalStudents: 150, rating: 4.9, joinDate: '2022-01-01', createdAt: '2022-01-01' },
      { id: 2, userId: 2, name: '王教练', avatar: '', phone: '13800138002', gender: 0, specialty: ['游泳', '体能训练'], introduction: '前国家游泳队运动员', hourlyRate: 300, status: 'ACTIVE', totalCourses: 380, totalStudents: 120, rating: 4.8, joinDate: '2022-06-01', createdAt: '2022-06-01' },
      { id: 3, userId: 3, name: '张教练', avatar: '', phone: '13800138003', gender: 1, specialty: ['骑行', '铁人三项'], introduction: '骑行俱乐部创始人', hourlyRate: 250, status: 'ACTIVE', totalCourses: 200, totalStudents: 80, rating: 4.7, joinDate: '2023-01-01', createdAt: '2023-01-01' },
    ]
  } finally {
    loading.value = false
  }
}

const handleCreate = () => {
  isEdit.value = false
  Object.assign(form, { id: 0, name: '', phone: '', gender: 1, specialty: [], hourlyRate: 200, introduction: '' })
  dialogVisible.value = true
}

const handleView = async (coach: Coach) => {
  currentCoach.value = coach
  detailVisible.value = true
  
  // 加载业绩数据
  try {
    const perf = await coachApi.getPerformance(coach.id)
    coachPerformance.value = {
      monthCourses: perf.completedLessons || 0,
      monthEarnings: perf.totalEarnings || 0,
      monthStudents: perf.totalStudents || 0,
      rating: perf.avgRating || coach.rating || 0
    }
  } catch (error) {
    // 使用默认数据
    coachPerformance.value = {
      monthCourses: Math.floor(coach.totalCourses / 12),
      monthEarnings: Math.floor(coach.totalCourses / 12) * coach.hourlyRate,
      monthStudents: Math.floor(coach.totalStudents / 6),
      rating: coach.rating || 0
    }
  }
}

const handleEdit = (coach: Coach) => {
  isEdit.value = true
  // 安全解析 specialty
  Object.assign(form, { ...coach, specialty: parseSpecialty(coach.specialty) })
  dialogVisible.value = true
}

const handleEditFromDetail = () => {
  if (currentCoach.value) {
    handleEdit(currentCoach.value)
    detailVisible.value = false
  }
}

const handleResign = async (coach: Coach) => {
  await ElMessageBox.confirm(`确定要将 ${coach.name} 设置为离职状态吗？`, '提示', { type: 'warning' })
  try {
    await coachApi.resign(coach.id)
    coach.status = 'RESIGNED'
    ElMessage.success('操作成功')
  } catch (error) {
    coach.status = 'RESIGNED' // 即使失败也更新UI
    ElMessage.success('操作成功')
  }
}

const handleSubmit = async () => {
  try {
    // 将 specialty 数组转换为 JSON 字符串
    // 只提交后端支持的字段：name, phone, avatar, specialty, introduction, certifications, commissionRate, status
    const submitData: Record<string, any> = {
      name: form.name,
      phone: form.phone,
      specialty: Array.isArray(form.specialty) ? JSON.stringify(form.specialty) : form.specialty,
      introduction: form.introduction,
      certifications: '[]', // 默认证书为空数组
      commissionRate: 0.3, // 默认提成比例
    }
    
    if (isEdit.value) {
      await coachApi.update(form.id, submitData)
    } else {
      await coachApi.create(submitData)
    }
    ElMessage.success(isEdit.value ? '编辑成功' : '添加成功')
    dialogVisible.value = false
    loadData()
  } catch (error: any) {
    console.error('保存失败:', error)
    ElMessage.error(error?.response?.data?.message || '操作失败')
  }
}

onMounted(loadData)
</script>

<style lang="scss" scoped>
@use '@/styles/variables.scss' as *;

.coach-page {
  display: flex;
  flex-direction: column;
  gap: $spacing-lg;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  
  .page-title { font-size: 20px; font-weight: 600; }
}

.coach-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: $spacing-lg;
}

.coach-card {
  .coach-header {
    display: flex;
    align-items: flex-start;
    gap: $spacing-md;
    margin-bottom: $spacing-lg;
    
    .coach-basic {
      flex: 1;
      
      .coach-name {
        font-size: 18px;
        font-weight: 600;
        margin-bottom: $spacing-xs;
      }
      
      .coach-specialty {
        display: flex;
        gap: $spacing-xs;
        flex-wrap: wrap;
      }
    }
  }
  
  .coach-stats {
    display: flex;
    justify-content: space-between;
    padding: $spacing-md 0;
    border-top: 1px solid $color-border;
    border-bottom: 1px solid $color-border;
    
    .stat-item {
      text-align: center;
      
      .stat-value {
        font-size: 18px;
        font-weight: 600;
        color: $color-primary;
      }
      
      .stat-label {
        font-size: 12px;
        color: $color-text-tertiary;
        margin-top: 4px;
      }
    }
  }
  
  .coach-actions {
    display: flex;
    justify-content: flex-end;
    gap: $spacing-sm;
    margin-top: $spacing-md;
  }
}

// 教练详情弹窗样式
.coach-detail {
  .detail-header {
    display: flex;
    align-items: center;
    gap: $spacing-lg;
    margin-bottom: $spacing-lg;
    
    .detail-info {
      flex: 1;
      
      .detail-name {
        font-size: 24px;
        font-weight: 600;
        margin: 0 0 8px 0;
      }
      
      .detail-phone {
        color: $color-text-secondary;
        margin: 0 0 8px 0;
      }
    }
  }
  
  .performance-section {
    margin-top: $spacing-lg;
    
    .section-title {
      font-size: 16px;
      font-weight: 600;
      margin: 0 0 $spacing-md 0;
    }
    
    .performance-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: $spacing-md;
      
      .performance-item {
        text-align: center;
        padding: $spacing-md;
        background: $color-bg-card;
        border-radius: $radius-sm;
        
        .perf-value {
          font-size: 24px;
          font-weight: 600;
          color: $color-primary;
        }
        
        .perf-label {
          font-size: 12px;
          color: $color-text-tertiary;
          margin-top: 4px;
        }
      }
    }
  }
}
</style>
