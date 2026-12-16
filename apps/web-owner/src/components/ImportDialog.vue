<template>
  <el-dialog
    v-model="visible"
    :title="`批量导入${typeLabel}`"
    width="520px"
    :close-on-click-modal="false"
    @close="handleClose"
  >
    <!-- 上传区域 -->
    <div v-if="!importResult" class="upload-section">
      <el-upload
        ref="uploadRef"
        class="upload-area"
        drag
        :auto-upload="false"
        :limit="1"
        accept=".xlsx,.xls"
        :on-change="handleFileChange"
        :on-exceed="handleExceed"
      >
        <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
        <div class="el-upload__text">
          将文件拖到此处，或<em>点击上传</em>
        </div>
        <template #tip>
          <div class="el-upload__tip">
            仅支持 .xlsx / .xls 格式，文件大小不超过 10MB
          </div>
        </template>
      </el-upload>
      
      <div class="download-template">
        <el-button link type="primary" @click="downloadTemplate">
          <el-icon><Download /></el-icon>
          下载导入模板
        </el-button>
      </div>
      
      <div class="import-tips">
        <h4>导入说明：</h4>
        <ul>
          <li v-for="tip in tips" :key="tip">{{ tip }}</li>
        </ul>
      </div>
    </div>
    
    <!-- 导入结果 -->
    <div v-else class="result-section">
      <div class="result-summary">
        <div class="summary-item success">
          <el-icon><CircleCheck /></el-icon>
          <span class="value">{{ importResult.success }}</span>
          <span class="label">成功</span>
        </div>
        <div class="summary-item fail">
          <el-icon><CircleClose /></el-icon>
          <span class="value">{{ importResult.failed }}</span>
          <span class="label">失败</span>
        </div>
        <div class="summary-item total">
          <el-icon><Document /></el-icon>
          <span class="value">{{ importResult.total }}</span>
          <span class="label">总计</span>
        </div>
      </div>
      
      <!-- 失败详情 -->
      <div v-if="importResult.errors?.length > 0" class="error-list">
        <h4>失败详情：</h4>
        <el-table :data="importResult.errors" max-height="250" size="small">
          <el-table-column prop="row" label="行号" width="60" />
          <el-table-column prop="phone" label="手机号" width="120" />
          <el-table-column prop="reason" label="失败原因" />
        </el-table>
      </div>
    </div>
    
    <template #footer>
      <template v-if="!importResult">
        <el-button @click="handleClose">取消</el-button>
        <el-button
          type="primary"
          :loading="loading"
          :disabled="!selectedFile"
          @click="handleImport"
        >
          开始导入
        </el-button>
      </template>
      <template v-else>
        <el-button @click="handleReset">继续导入</el-button>
        <el-button type="primary" @click="handleClose">完成</el-button>
      </template>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { ElMessage, type UploadInstance, type UploadFile, type UploadRawFile } from 'element-plus'
import type { ImportResult } from '@/api'

const props = defineProps<{
  modelValue: boolean
  type: 'member' | 'coach'
  importFn: (file: File) => Promise<ImportResult>
  downloadFn: () => Promise<any>
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'success'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

const typeLabel = computed(() => props.type === 'member' ? '会员' : '教练')

const tips = computed(() => {
  if (props.type === 'member') {
    return [
      '手机号为必填项，将作为登录凭证',
      '姓名、性别、生日、备注为选填',
      '性别填写"男"或"女"',
      '生日格式：YYYY-MM-DD（如：1990-01-15）',
      '已存在的手机号将更新对应会员信息'
    ]
  }
  return [
    '手机号和姓名为必填项',
    '性别、擅长课程、简介、联系方式为选填',
    '擅长课程多个用逗号分隔（如：跑步训练,体能训练）',
    '导入后教练默认为「待审核」状态',
    '已存在的手机号将更新对应教练信息'
  ]
})

const uploadRef = ref<UploadInstance>()
const loading = ref(false)
const selectedFile = ref<File | null>(null)
const importResult = ref<ImportResult | null>(null)

// 文件选择
const handleFileChange = (file: UploadFile) => {
  if (file.raw) {
    selectedFile.value = file.raw
  }
}

// 文件超出限制
const handleExceed = (files: File[]) => {
  uploadRef.value?.clearFiles()
  if (files.length > 0) {
    const file = files[0] as UploadRawFile
    uploadRef.value?.handleStart(file)
    selectedFile.value = file
  }
}

// 下载模板
const downloadTemplate = async () => {
  try {
    const blob = await props.downloadFn()
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${props.type === 'member' ? '会员' : '教练'}导入模板.xlsx`
    link.click()
    window.URL.revokeObjectURL(url)
    ElMessage.success('模板下载成功')
  } catch (error) {
    console.error('Download failed:', error)
    ElMessage.error('模板下载失败')
  }
}

// 执行导入
const handleImport = async () => {
  if (!selectedFile.value) {
    ElMessage.warning('请先选择文件')
    return
  }
  
  loading.value = true
  try {
    const result = await props.importFn(selectedFile.value)
    importResult.value = result
    
    if (result.success > 0) {
      emit('success')
    }
    
    if (result.failed === 0) {
      ElMessage.success(`成功导入 ${result.success} 条数据`)
    } else {
      ElMessage.warning(`导入完成：成功 ${result.success} 条，失败 ${result.failed} 条`)
    }
  } catch (error: any) {
    console.error('Import failed:', error)
    ElMessage.error(error.message || '导入失败，请检查文件格式')
  } finally {
    loading.value = false
  }
}

// 重置
const handleReset = () => {
  uploadRef.value?.clearFiles()
  selectedFile.value = null
  importResult.value = null
}

// 关闭
const handleClose = () => {
  handleReset()
  visible.value = false
}

// 监听visible变化，重置状态
watch(visible, (val) => {
  if (!val) {
    handleReset()
  }
})
</script>

<style lang="scss" scoped>
@use '@/styles/variables.scss' as *;

.upload-section {
  .upload-area {
    width: 100%;
    
    :deep(.el-upload-dragger) {
      width: 100%;
      padding: 40px 20px;
    }
  }
  
  .download-template {
    margin-top: 16px;
    text-align: center;
  }
  
  .import-tips {
    margin-top: 20px;
    padding: 16px;
    background: #f5f7fa;
    border-radius: 8px;
    
    h4 {
      margin: 0 0 12px 0;
      font-size: 14px;
      color: $color-text-primary;
    }
    
    ul {
      margin: 0;
      padding-left: 20px;
      
      li {
        font-size: 13px;
        color: $color-text-secondary;
        line-height: 1.8;
      }
    }
  }
}

.result-section {
  .result-summary {
    display: flex;
    justify-content: center;
    gap: 40px;
    padding: 30px 0;
    
    .summary-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      
      .el-icon {
        font-size: 32px;
      }
      
      .value {
        font-size: 28px;
        font-weight: 600;
      }
      
      .label {
        font-size: 14px;
        color: $color-text-secondary;
      }
      
      &.success {
        .el-icon, .value { color: $color-success; }
      }
      
      &.fail {
        .el-icon, .value { color: $color-danger; }
      }
      
      &.total {
        .el-icon, .value { color: $color-primary; }
      }
    }
  }
  
  .error-list {
    padding-top: 20px;
    border-top: 1px solid $color-border;
    
    h4 {
      margin: 0 0 12px 0;
      font-size: 14px;
      color: $color-text-primary;
    }
  }
}
</style>
