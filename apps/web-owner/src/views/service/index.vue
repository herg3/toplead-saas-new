<template>
  <div class="service-page">
    <div class="page-header">
      <h2>主营业务板块</h2>
      <el-button type="primary" @click="handleAdd">
        <el-icon><Plus /></el-icon>
        新增业务
      </el-button>
    </div>

    <!-- 业务板块列表 -->
    <el-table :data="serviceList" v-loading="loading" stripe>
      <el-table-column label="排序" prop="sortOrder" width="80" />
      <el-table-column label="封面" width="120">
        <template #default="{ row }">
          <el-image
            v-if="row.coverImage"
            :src="getServiceCoverUrl(row)"
            :preview-src-list="[getServiceCoverUrl(row)]"
            fit="cover"
            style="width: 80px; height: 60px; border-radius: 4px;"
          />
          <span v-else class="no-image">暂无封面</span>
        </template>
      </el-table-column>
      <el-table-column label="业务名称" prop="name" min-width="120" />
      <el-table-column label="业务描述" prop="description" min-width="200" show-overflow-tooltip />
      <el-table-column label="关联课程" width="100">
        <template #default="{ row }">
          {{ getRelatedCount(row.relatedCourses) }} 个
        </template>
      </el-table-column>
      <el-table-column label="关联教练" width="100">
        <template #default="{ row }">
          {{ getRelatedCount(row.relatedCoaches) }} 位
        </template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-switch
            v-model="row.status"
            :active-value="1"
            :inactive-value="0"
            @change="handleStatusChange(row)"
          />
        </template>
      </el-table-column>
      <el-table-column label="操作" width="150" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link @click="handleEdit(row)">编辑</el-button>
          <el-button type="danger" link @click="handleDelete(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <!-- 编辑弹窗 -->
    <el-dialog
      v-model="dialogVisible"
      :title="editingId ? '编辑业务板块' : '新增业务板块'"
      width="700px"
      destroy-on-close
    >
      <el-form :model="form" label-width="100px" :rules="rules" ref="formRef">
        <el-form-item label="业务名称" prop="name">
          <el-input v-model="form.name" placeholder="请输入业务名称" maxlength="50" />
        </el-form-item>

        <el-form-item label="业务描述" prop="description">
          <el-input
            v-model="form.description"
            type="textarea"
            :rows="3"
            placeholder="请输入业务描述"
            maxlength="500"
            show-word-limit
          />
        </el-form-item>

        <el-form-item label="封面图片">
          <el-upload
            class="cover-uploader"
            action="#"
            :auto-upload="false"
            :show-file-list="false"
            :on-change="handleCoverChange"
            accept="image/*"
          >
            <div v-if="coverPreviewUrl" class="cover-preview">
              <img :src="coverPreviewUrl" alt="封面" />
              <div class="cover-overlay">
                <el-icon><Plus /></el-icon>
                <span>更换</span>
              </div>
            </div>
            <div v-else class="cover-placeholder">
              <el-icon><Plus /></el-icon>
              <span>上传封面</span>
            </div>
          </el-upload>
          <div class="upload-tip">建议尺寸：750×400px</div>
        </el-form-item>

        <el-form-item label="关联课程">
          <el-select
            v-model="form.relatedCourses"
            multiple
            filterable
            placeholder="选择关联的课程"
            style="width: 100%;"
          >
            <el-option
              v-for="course in courseOptions"
              :key="course.id"
              :label="course.name"
              :value="course.id"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="关联教练">
          <el-select
            v-model="form.relatedCoaches"
            multiple
            filterable
            placeholder="选择关联的教练"
            style="width: 100%;"
          >
            <el-option
              v-for="coach in coachOptions"
              :key="coach.id"
              :label="coach.name"
              :value="coach.id"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="详情内容">
          <el-input
            v-model="form.detailContent"
            type="textarea"
            :rows="5"
            placeholder="请输入详情内容（支持富文本描述）"
          />
        </el-form-item>

        <el-form-item label="排序">
          <el-input-number v-model="form.sortOrder" :min="0" :max="999" />
          <span class="sort-tip">数字越小排序越靠前</span>
        </el-form-item>

        <el-form-item label="状态">
          <el-radio-group v-model="form.status">
            <el-radio :value="1">上架</el-radio>
            <el-radio :value="0">下架</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit" :loading="submitting">
          {{ editingId ? '保存' : '创建' }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, reactive } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type UploadFile } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { serviceApi, courseApi, coachApi, settingsApi, type ServiceSection } from '@/api'
import { resolvePublicAssetUrl, resolveSignedUploadUrl } from '@/utils/signed-upload-url'

const loading = ref(false)
const submitting = ref(false)
const dialogVisible = ref(false)
const editingId = ref<number | null>(null)
const formRef = ref<FormInstance>()
const coverFile = ref<File | null>(null)
const coverPreviewUrl = ref('')

const serviceList = ref<ServiceSection[]>([])
const courseOptions = ref<{ id: number; name: string }[]>([])
const coachOptions = ref<{ id: number; name: string }[]>([])
const serviceCoverUrls = reactive<Record<number, string>>({})

const form = reactive({
  name: '',
  description: '',
  coverImage: '',
  detailContent: '',
  relatedCourses: [] as number[],
  relatedCoaches: [] as number[],
  sortOrder: 0,
  status: 1,
})

const rules = {
  name: [{ required: true, message: '请输入业务名称', trigger: 'blur' }],
}

const getServiceCoverUrl = (row: ServiceSection): string => {
  return serviceCoverUrls[row.id] || resolvePublicAssetUrl(row.coverImage, '')
}

const resolveServiceCoverUrls = async (list: ServiceSection[]) => {
  await Promise.all(
    list.map(async (item) => {
      try {
        serviceCoverUrls[item.id] = await resolveSignedUploadUrl(item.coverImage, '')
      } catch {
        serviceCoverUrls[item.id] = resolvePublicAssetUrl(item.coverImage, '')
      }
    })
  )
}

// 加载业务板块列表
const loadServiceList = async () => {
  loading.value = true
  try {
    serviceList.value = await serviceApi.getList(true)
    await resolveServiceCoverUrls(serviceList.value)
  } catch (error) {
    console.error('加载失败:', error)
    ElMessage.error('加载业务板块失败')
  } finally {
    loading.value = false
  }
}

// 加载课程和教练选项
const loadOptions = async () => {
  try {
    const [courses, coaches] = await Promise.all([
      courseApi.getList({ status: 1, page: 1, pageSize: 100 }),
      coachApi.getList({ status: 'ACTIVE', page: 1, pageSize: 100 }),
    ])
    courseOptions.value = (courses.list || []).map((c: any) => ({ id: c.id, name: c.name }))
    coachOptions.value = (coaches.list || []).map((c: any) => ({ id: c.id, name: c.name }))
  } catch (error) {
    console.error('加载选项失败:', error)
  }
}

// 获取关联数量
const getRelatedCount = (relatedStr: string | number[] | undefined) => {
  if (!relatedStr) return 0
  if (Array.isArray(relatedStr)) return relatedStr.length
  try {
    const arr = JSON.parse(relatedStr)
    return Array.isArray(arr) ? arr.length : 0
  } catch {
    return 0
  }
}

// 重置表单
const resetForm = () => {
  form.name = ''
  form.description = ''
  form.coverImage = ''
  form.detailContent = ''
  form.relatedCourses = []
  form.relatedCoaches = []
  form.sortOrder = 0
  form.status = 1
  coverFile.value = null
  coverPreviewUrl.value = ''
  editingId.value = null
}

// 新增
const handleAdd = () => {
  resetForm()
  dialogVisible.value = true
}

// 编辑
const handleEdit = async (row: ServiceSection) => {
  resetForm()
  editingId.value = row.id
  form.name = row.name
  form.description = row.description || ''
  form.coverImage = row.coverImage || ''
  coverPreviewUrl.value = getServiceCoverUrl(row)
  form.detailContent = row.detailContent || ''
  form.sortOrder = Number(row.sortOrder) || 0
  form.status = Number(row.status)

  // 解析关联数据（安全解析，兑容数组和JSON字符串）
  if (row.relatedCourses) {
    if (Array.isArray(row.relatedCourses)) {
      form.relatedCourses = row.relatedCourses
    } else {
      try {
        form.relatedCourses = JSON.parse(row.relatedCourses as any) || []
      } catch {
        form.relatedCourses = []
      }
    }
  }
  if (row.relatedCoaches) {
    if (Array.isArray(row.relatedCoaches)) {
      form.relatedCoaches = row.relatedCoaches
    } else {
      try {
        form.relatedCoaches = JSON.parse(row.relatedCoaches as any) || []
      } catch {
        form.relatedCoaches = []
      }
    }
  }

  dialogVisible.value = true
}

// 封面上传处理
const handleCoverChange = (file: UploadFile) => {
  if (file.raw) {
    coverPreviewUrl.value = URL.createObjectURL(file.raw)
    coverFile.value = file.raw
  }
}

// 状态切换
const handleStatusChange = async (row: ServiceSection) => {
  try {
    await serviceApi.update(row.id, { status: row.status })
    ElMessage.success(row.status === 1 ? '已上架' : '已下架')
  } catch (error) {
    // 回滚状态
    row.status = row.status === 1 ? 0 : 1
    ElMessage.error('操作失败')
  }
}

// 删除
const handleDelete = async (row: ServiceSection) => {
  try {
    await ElMessageBox.confirm(`确定删除业务板块"${row.name}"吗？`, '删除确认', {
      type: 'warning',
    })
    await serviceApi.remove(row.id)
    ElMessage.success('删除成功')
    loadServiceList()
  } catch (error: any) {
    if (error !== 'cancel') {
      ElMessage.error('删除失败')
    }
  }
}

// 提交表单
const handleSubmit = async () => {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    // 如果有新上传的封面图片，先上传
    let coverImage = form.coverImage
    if (coverFile.value) {
      try {
        const res = await settingsApi.uploadFile(coverFile.value, 'banner')
        coverImage = res.url
      } catch {
        ElMessage.error('封面图片上传失败')
        return
      }
    } else if (coverImage?.startsWith('blob:')) {
      // blob URL 无法使用，清空
      coverImage = ''
    }

    const data = {
      name: form.name,
      description: form.description,
      coverImage,
      detailContent: form.detailContent,
      relatedCourses: form.relatedCourses,
      relatedCoaches: form.relatedCoaches,
      sortOrder: form.sortOrder,
      status: form.status,
    }

    if (editingId.value) {
      await serviceApi.update(editingId.value, data)
      ElMessage.success('更新成功')
    } else {
      await serviceApi.create(data)
      ElMessage.success('创建成功')
    }

    dialogVisible.value = false
    loadServiceList()
  } catch (error) {
    console.error('提交失败:', error)
    ElMessage.error('操作失败')
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  loadServiceList()
  loadOptions()
})
</script>

<style scoped lang="scss">
.service-page {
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
  }
}

.no-image {
  color: #999;
  font-size: 12px;
}

.cover-uploader {
  .cover-preview {
    position: relative;
    width: 200px;
    height: 120px;
    border-radius: 8px;
    overflow: hidden;
    cursor: pointer;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .cover-overlay {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      opacity: 0;
      transition: opacity 0.2s;
      color: #fff;
    }

    &:hover .cover-overlay {
      opacity: 1;
    }
  }

  .cover-placeholder {
    width: 200px;
    height: 120px;
    border: 2px dashed #dcdfe6;
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: border-color 0.2s;
    color: #999;

    &:hover {
      border-color: #409eff;
      color: #409eff;
    }

    .el-icon {
      font-size: 24px;
      margin-bottom: 8px;
    }
  }
}

.upload-tip {
  font-size: 12px;
  color: #999;
  margin-top: 8px;
}

.sort-tip {
  margin-left: 10px;
  font-size: 12px;
  color: #999;
}
</style>
