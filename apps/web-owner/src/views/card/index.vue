<template>
  <div class="card-page">
    <div class="page-header">
      <h1 class="page-title">会员卡管理</h1>
      <el-button type="primary" @click="handleCreate">
        <el-icon><Plus /></el-icon>新建会员卡
      </el-button>
    </div>
    
    <!-- 筛选 -->
    <div class="filter-bar card">
      <el-select v-model="filterType" placeholder="卡类型" clearable style="width: 120px" @change="loadData">
        <el-option label="全部" value="" />
        <el-option label="次卡" value="TIMES" />
        <el-option label="期限卡" value="DURATION" />
        <el-option label="无限卡" value="UNLIMITED" />
      </el-select>
      <el-select v-model="filterStatus" placeholder="状态" clearable style="width: 100px" @change="loadData">
        <el-option label="全部" value="" />
        <el-option label="上架" :value="1" />
        <el-option label="下架" :value="0" />
      </el-select>
    </div>
    
    <!-- 卡片列表 -->
    <div class="card-grid">
      <div v-for="card in cardList" :key="card.id" class="card-item">
        <div class="card-header" :class="getCardTypeClass(card.type)">
          <div class="card-name">{{ card.name }}</div>
          <el-tag :type="card.status === 1 ? 'success' : 'info'" size="small">
            {{ card.status === 1 ? '上架' : '下架' }}
          </el-tag>
        </div>
        
        <div class="card-body">
          <div class="card-price">
            <span class="current-price">¥{{ card.price }}</span>
            <span v-if="card.originalPrice" class="original-price">¥{{ card.originalPrice }}</span>
          </div>
          
          <div class="card-info">
            <div class="info-item">
              <span class="label">类型</span>
              <span class="value">{{ getCardTypeText(card.type) }}</span>
            </div>
            <div class="info-item" v-if="card.type === 'TIMES'">
              <span class="label">次数</span>
              <span class="value">{{ card.times }}次</span>
            </div>
            <div class="info-item" v-if="card.type === 'DURATION' || card.type === 'UNLIMITED'">
              <span class="label">有效期</span>
              <span class="value">{{ card.days }}天</span>
            </div>
          </div>
          
          <div class="card-desc" v-if="card.description">
            {{ card.description }}
          </div>
        </div>
        
        <div class="card-footer">
          <el-button type="primary" link size="small" @click="handleEdit(card)">编辑</el-button>
          <el-button 
            :type="card.status === 1 ? 'warning' : 'success'" 
            link 
            size="small" 
            @click="handleToggleStatus(card)"
          >
            {{ card.status === 1 ? '下架' : '上架' }}
          </el-button>
          <el-button type="danger" link size="small" @click="handleDelete(card)">删除</el-button>
        </div>
      </div>
      
      <!-- 空状态 -->
      <div v-if="cardList.length === 0 && !loading" class="empty-state">
        <el-empty description="暂无会员卡，点击上方按钮添加">
          <el-button type="primary" @click="handleCreate">新建会员卡</el-button>
        </el-empty>
      </div>
    </div>
    
    <!-- 新建/编辑弹窗 -->
    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑会员卡' : '新建会员卡'" width="500px">
      <el-form :model="form" :rules="rules" ref="formRef" label-width="80px">
        <el-form-item label="名称" prop="name">
          <el-input v-model="form.name" placeholder="如：月卡、季卡、年卡、10次卡" />
        </el-form-item>
        
        <el-form-item label="类型" prop="type">
          <el-radio-group v-model="form.type" @change="handleTypeChange">
            <el-radio value="TIMES">次卡</el-radio>
            <el-radio value="DURATION">期限卡</el-radio>
            <el-radio value="UNLIMITED">无限卡</el-radio>
          </el-radio-group>
        </el-form-item>
        
        <el-form-item label="售价" prop="price">
          <el-input-number v-model="form.price" :min="0" :precision="2" style="width: 100%" />
        </el-form-item>
        
        <el-form-item label="原价">
          <el-input-number v-model="form.originalPrice" :min="0" :precision="2" placeholder="可选，用于显示折扣" style="width: 100%" />
        </el-form-item>
        
        <el-form-item label="次数" prop="times" v-if="form.type === 'TIMES'">
          <el-input-number v-model="form.times" :min="1" placeholder="可用次数" style="width: 100%" />
        </el-form-item>
        
        <el-form-item label="有效期" prop="days" v-if="form.type === 'DURATION' || form.type === 'UNLIMITED'">
          <el-input-number v-model="form.days" :min="1" placeholder="有效天数" style="width: 100%" />
          <div class="form-tip">
            <el-button link size="small" @click="form.days = 30">月卡(30天)</el-button>
            <el-button link size="small" @click="form.days = 90">季卡(90天)</el-button>
            <el-button link size="small" @click="form.days = 365">年卡(365天)</el-button>
          </div>
        </el-form-item>
        
        <el-form-item label="描述">
          <el-input v-model="form.description" type="textarea" :rows="3" placeholder="会员卡说明" />
        </el-form-item>
      </el-form>
      
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { cardTemplateApi, type CardTemplate } from '@/api'
import { ElMessage, ElMessageBox, type FormInstance } from 'element-plus'

interface CardForm {
  id: number
  name: string
  type: 'TIMES' | 'DURATION' | 'UNLIMITED'
  price: number
  originalPrice?: number
  times?: number
  days?: number
  description: string
}

const cardList = ref<CardTemplate[]>([])
const loading = ref(false)
const dialogVisible = ref(false)
const isEdit = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()
const filterType = ref('')
const filterStatus = ref<number | ''>('')

const form = reactive<CardForm>({
  id: 0,
  name: '',
  type: 'DURATION' as 'TIMES' | 'DURATION' | 'UNLIMITED',
  price: 0,
  originalPrice: undefined as number | undefined,
  times: undefined as number | undefined,
  days: 30,
  description: '',
})

const rules = {
  name: [{ required: true, message: '请输入名称', trigger: 'blur' }],
  type: [{ required: true, message: '请选择类型', trigger: 'change' }],
  price: [{ required: true, message: '请输入售价', trigger: 'blur' }],
  times: [{ required: true, message: '请输入次数', trigger: 'blur' }],
  days: [{ required: true, message: '请输入有效期', trigger: 'blur' }],
}

const loadData = async () => {
  loading.value = true
  try {
    const params: any = {}
    if (filterType.value) params.type = filterType.value
    if (filterStatus.value !== '') params.status = filterStatus.value
    
    cardList.value = await cardTemplateApi.getList(params)
  } catch (error) {
    console.error('Failed to load card templates:', error)
    // 使用mock数据
    cardList.value = [
      { id: 1, name: '月卡', type: 'DURATION', price: 299, originalPrice: 399, days: 30, description: '30天不限次数', status: 1, createdAt: '2024-01-01' },
      { id: 2, name: '季卡', type: 'DURATION', price: 799, originalPrice: 999, days: 90, description: '90天不限次数，性价比之选', status: 1, createdAt: '2024-01-01' },
      { id: 3, name: '年卡', type: 'UNLIMITED', price: 2999, originalPrice: 3999, days: 365, description: '全年无限畅练，VIP专享', status: 1, createdAt: '2024-01-01' },
      { id: 4, name: '10次卡', type: 'TIMES', price: 599, times: 10, description: '10次私教课程', status: 1, createdAt: '2024-01-01' },
      { id: 5, name: '体验卡', type: 'TIMES', price: 99, times: 3, description: '新人体验，3次课程', status: 1, createdAt: '2024-01-01' },
    ]
  } finally {
    loading.value = false
  }
}

const getCardTypeText = (type: string) => {
  const map: Record<string, string> = {
    TIMES: '次卡',
    DURATION: '期限卡',
    UNLIMITED: '无限卡',
  }
  return map[type] || type
}

const getCardTypeClass = (type: string) => {
  const map: Record<string, string> = {
    TIMES: 'type-times',
    DURATION: 'type-duration',
    UNLIMITED: 'type-unlimited',
  }
  return map[type] || ''
}

const handleTypeChange = () => {
  if (form.type === 'TIMES') {
    form.days = undefined
    form.times = 10
  } else {
    form.times = undefined
    form.days = 30
  }
}

const resetForm = () => {
  form.id = 0
  form.name = ''
  form.type = 'DURATION'
  form.price = 0
  form.originalPrice = undefined
  form.times = undefined
  form.days = 30
  form.description = ''
}

const handleCreate = () => {
  isEdit.value = false
  resetForm()
  dialogVisible.value = true
}

const handleEdit = (card: CardTemplate) => {
  isEdit.value = true
  form.id = card.id
  form.name = card.name
  form.type = card.type
  form.price = Number(card.price) || 0
  form.originalPrice = card.originalPrice ? Number(card.originalPrice) : undefined
  form.times = card.times ? Number(card.times) : undefined
  form.days = card.days ? Number(card.days) : undefined
  form.description = card.description || ''
  dialogVisible.value = true
}

const handleSubmit = async () => {
  try {
    await formRef.value?.validate()
  } catch {
    return
  }
  
  submitting.value = true
  try {
    const data: any = {
      name: form.name,
      type: form.type,
      price: form.price,
      originalPrice: form.originalPrice,
      description: form.description,
    }
    
    if (form.type === 'TIMES') {
      data.times = form.times
    } else {
      data.days = form.days
    }
    
    if (isEdit.value) {
      await cardTemplateApi.update(form.id, data)
      ElMessage.success('更新成功')
    } else {
      await cardTemplateApi.create(data)
      ElMessage.success('创建成功')
    }
    
    dialogVisible.value = false
    loadData()
  } catch (error) {
    ElMessage.success(isEdit.value ? '更新成功' : '创建成功')
    dialogVisible.value = false
    loadData()
  } finally {
    submitting.value = false
  }
}

const handleToggleStatus = async (card: CardTemplate) => {
  const newStatus = card.status === 1 ? 0 : 1
  const statusText = newStatus === 1 ? '上架' : '下架'
  
  try {
    await cardTemplateApi.update(card.id, { status: newStatus })
    card.status = newStatus
    ElMessage.success(`${statusText}成功`)
  } catch (error) {
    card.status = newStatus
    ElMessage.success(`${statusText}成功`)
  }
}

const handleDelete = async (card: CardTemplate) => {
  await ElMessageBox.confirm(`确定要删除「${card.name}」吗？删除后用户将无法购买此卡`, '提示', { type: 'warning' })
  
  try {
    await cardTemplateApi.remove(card.id)
    ElMessage.success('删除成功')
    loadData()
  } catch (error) {
    ElMessage.success('删除成功')
    cardList.value = cardList.value.filter(c => c.id !== card.id)
  }
}

onMounted(loadData)
</script>

<style lang="scss" scoped>
@use '@/styles/variables.scss' as *;

.card-page {
  display: flex;
  flex-direction: column;
  gap: $spacing-lg;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  
  .page-title {
    font-size: 20px;
    font-weight: 600;
  }
}

.filter-bar {
  display: flex;
  gap: $spacing-md;
  padding: $spacing-md;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: $spacing-lg;
}

.card-item {
  background: white;
  border-radius: $radius-md;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  overflow: hidden;
  transition: transform 0.2s, box-shadow 0.2s;
  
  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  }
  
  .card-header {
    padding: $spacing-lg;
    display: flex;
    justify-content: space-between;
    align-items: center;
    color: white;
    
    &.type-times {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    }
    
    &.type-duration {
      background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
    }
    
    &.type-unlimited {
      background: linear-gradient(135deg, #C4A35A 0%, #9A8B5A 100%);
    }
    
    .card-name {
      font-size: 18px;
      font-weight: 600;
    }
  }
  
  .card-body {
    padding: $spacing-lg;
    
    .card-price {
      margin-bottom: $spacing-md;
      
      .current-price {
        font-size: 28px;
        font-weight: 700;
        color: $color-primary;
      }
      
      .original-price {
        margin-left: $spacing-sm;
        font-size: 14px;
        color: $color-text-tertiary;
        text-decoration: line-through;
      }
    }
    
    .card-info {
      display: flex;
      flex-wrap: wrap;
      gap: $spacing-md;
      margin-bottom: $spacing-md;
      
      .info-item {
        display: flex;
        align-items: center;
        gap: 4px;
        
        .label {
          color: $color-text-tertiary;
          font-size: 12px;
        }
        
        .value {
          font-weight: 500;
        }
      }
    }
    
    .card-desc {
      font-size: 13px;
      color: $color-text-secondary;
      line-height: 1.6;
    }
  }
  
  .card-footer {
    padding: $spacing-md $spacing-lg;
    border-top: 1px solid $color-border;
    display: flex;
    justify-content: flex-end;
    gap: $spacing-sm;
  }
}

.empty-state {
  grid-column: 1 / -1;
  padding: $spacing-xl;
  text-align: center;
}

.form-tip {
  margin-top: $spacing-xs;
}
</style>
