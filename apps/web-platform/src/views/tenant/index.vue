<template>
  <div class="page-container">
    <div class="page-header">
      <h3 class="page-title">商户管理</h3>
      <el-button type="primary" @click="openDialog()">
        <el-icon><Plus /></el-icon>新建商户
      </el-button>
    </div>

    <!-- 筛选 -->
    <div class="filter-bar">
      <el-input v-model="filters.keyword" placeholder="搜索商户名称/联系人" clearable style="width: 240px;" @change="loadData" />
      <el-select v-model="filters.status" placeholder="状态" clearable style="width: 120px;" :teleported="false" @change="loadData">
        <el-option label="全部" value="" />
        <el-option label="正常" :value="1" />
        <el-option label="禁用" :value="0" />
      </el-select>
    </div>

    <!-- 表格 -->
    <el-table :data="tableData" v-loading="loading" stripe>
      <el-table-column prop="id" label="ID" width="80" />
      <el-table-column prop="name" label="商户名称" min-width="150" />
      <el-table-column label="联系人" width="100">
        <template #default="{ row }">
          {{ row.contactName || '-' }}
        </template>
      </el-table-column>
      <el-table-column prop="phone" label="联系电话" width="130" />
      <el-table-column label="订阅套餐" width="120">
        <template #default="{ row }">
          <el-tag>{{ row.currentPlan?.displayName || row.plan?.displayName || '免费版' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="用户/课程/教练" width="130">
        <template #default="{ row }">
          {{ row._count?.users || 0 }} / {{ row._count?.courses || 0 }} / {{ row._count?.coaches || 0 }}
        </template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-switch :model-value="row.status === 1" @change="toggleStatus(row)" />
        </template>
      </el-table-column>
      <el-table-column label="商城" width="120">
        <template #default="{ row }">
          <el-switch :model-value="!!row.mallEnabled" @change="toggleMallEnabled(row)" />
        </template>
      </el-table-column>
      <el-table-column prop="createdAt" label="入驻时间" width="120">
        <template #default="{ row }">
          {{ formatDate(row.createdAt) }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="150" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link @click="openDialog(row)">编辑</el-button>
          <el-button type="danger" link @click="handleDelete(row)">删除</el-button>
          <el-button type="primary" link @click="viewInvitees(row)">邀请商家</el-button>
        </template>
      </el-table-column>
    </el-table>

    <!-- 分页 -->
    <el-pagination
      v-model:current-page="pagination.page"
      v-model:page-size="pagination.pageSize"
      :total="pagination.total"
      :page-sizes="[10, 20, 50]"
      layout="total, sizes, prev, pager, next"
      style="margin-top: 16px; justify-content: flex-end;"
      @change="loadData"
    />

    <!-- 邀请商家弹窗 -->
    <el-dialog v-model="inviteeDialogVisible" title="邀请商家列表" width="900px">
      <div v-if="currentTenant" style="margin-bottom:16px;">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="商户名称">{{ currentTenant.name }}</el-descriptions-item>
          <el-descriptions-item label="邀请总数">{{ inviteeStats.total }}</el-descriptions-item>
        </el-descriptions>
      </div>
      
      <el-table :data="inviteeList" v-loading="loadingInvitees" stripe>
        <el-table-column prop="id" label="ID" width="80" />
        <el-table-column prop="storeName" label="店铺名称" min-width="150" />
        <el-table-column prop="phone" label="联系电话" width="130" />
        <el-table-column prop="address" label="地址" min-width="150" />
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'danger'">
              {{ row.status === 1 ? '正常' : '禁用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="enrolledAt" label="入驻时间" width="120">
          <template #default="{ row }">
            {{ formatDate(row.enrolledAt) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="100" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="viewTenantDetail(row.id)">查看</el-button>
          </template>
        </el-table-column>
      </el-table>
      
      <template #footer>
        <el-button @click="inviteeDialogVisible = false">关闭</el-button>
      </template>
    </el-dialog>

    <!-- 弹窗 -->
    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑商户' : '新建商户'" width="600px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="商户名称" prop="name">
          <el-input v-model="form.name" placeholder="请输入商户名称" />
        </el-form-item>
        <el-form-item label="联系人" prop="contactName">
          <el-input v-model="form.contactName" placeholder="请输入联系人" />
        </el-form-item>
        <el-form-item label="联系电话" prop="contactPhone">
          <el-input v-model="form.contactPhone" placeholder="请输入联系电话" />
        </el-form-item>
        <el-form-item label="邮箱" prop="email">
          <el-input v-model="form.email" placeholder="请输入邮箱" />
        </el-form-item>
        <el-form-item label="地址" prop="address">
          <el-input v-model="form.address" placeholder="请输入地址" />
        </el-form-item>
        <el-form-item label="订阅套餐" prop="planId">
          <el-select v-model="form.planId" placeholder="请选择套餐" style="width: 100%;" :teleported="false">
            <el-option v-for="plan in plans" :key="plan.id" :label="plan.displayName" :value="plan.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="商城功能">
          <el-switch v-model="form.mallEnabled" />
        </el-form-item>
        <el-form-item label="商家展示图">
          <div style="display:flex; flex-direction:column; gap:8px;">
            <el-upload
              class="list-image-uploader"
              :action="uploadUrl"
              :headers="uploadHeaders"
              name="file"
              :show-file-list="false"
              accept="image/*"
              :on-success="handleListImageSuccess"
              :on-error="handleListImageError"
            >
              <img v-if="form.listImage || listImagePreviewUrl" :src="listImagePreviewUrl" style="width:240px;height:135px;object-fit:cover;border-radius:8px;border:1px solid #ddd;" />
              <div v-else style="width:240px;height:135px;display:flex;align-items:center;justify-content:center;border:1px dashed #ddd;border-radius:8px;cursor:pointer;background:#f5f5f5;">
                <div style="text-align:center;color:#999;">
                  <div style="font-size:28px;">+</div>
                  <div style="font-size:12px;margin-top:4px;">上传展示图</div>
                </div>
              </div>
            </el-upload>
            <div style="font-size:12px;color:#999;">建议尺寸 375×210，用于商家选择页展示</div>
            <el-button v-if="form.listImage" type="danger" size="small" text @click="clearListImage">删除图片</el-button>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { tenantApi, subscriptionApi } from '@/api'
import type { Tenant, SubscriptionPlan } from '@/types'
import { resolvePublicAssetUrl, resolveSignedUploadUrl } from '@/utils/signed-upload-url'

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000'

const uploadUrl = `${API_BASE}/api/upload`
const uploadHeaders = computed(() => ({
  Authorization: `Bearer ${localStorage.getItem('platform_token') || ''}`,
}))

const loading = ref(false)
const submitting = ref(false)
const dialogVisible = ref(false)
const inviteeDialogVisible = ref(false)
const formRef = ref<FormInstance>()
const editingId = ref<number | null>(null)
const currentTenant = ref<Tenant | null>(null)

const tableData = ref<Tenant[]>([])
const plans = ref<SubscriptionPlan[]>([])
const inviteeList = ref<any[]>([])
const inviteeStats = ref({ total: 0 })
const loadingInvitees = ref(false)
const listImagePreviewUrl = ref('')

const filters = reactive({
  keyword: '',
  status: '' as number | string,
})

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0,
})

const form = reactive({
  name: '',
  contactName: '',
  contactPhone: '',
  email: '',
  address: '',
  planId: null as number | null,
  mallEnabled: false,
  listImage: '',
})

const syncListImagePreviewUrl = async () => {
  try {
    listImagePreviewUrl.value = await resolveSignedUploadUrl(form.listImage, '')
  } catch {
    listImagePreviewUrl.value = resolvePublicAssetUrl(form.listImage, '')
  }
}

const rules: FormRules = {
  name: [{ required: true, message: '请输入商户名称', trigger: 'blur' }],
  contactName: [{ required: true, message: '请输入联系人', trigger: 'blur' }],
  contactPhone: [{ required: true, message: '请输入联系电话', trigger: 'blur' }],
}

const formatDate = (date: string) => new Date(date).toLocaleDateString('zh-CN')

const loadData = async () => {
  loading.value = true
  try {
    const params: any = {
      page: pagination.page,
      pageSize: pagination.pageSize,
    }
    if (filters.keyword) params.keyword = filters.keyword
    if (filters.status !== '') params.status = filters.status
    
    const res = await tenantApi.getList(params)
    tableData.value = res.list || res.items || []
    pagination.total = res.total || 0
  } catch (e) {
    tableData.value = []
    pagination.total = 0
  } finally {
    loading.value = false
  }
}

const loadPlans = async () => {
  try {
    const res = await subscriptionApi.getPlans({ pageSize: 100 })
    plans.value = res.list || res.items || []
  } catch (e) {
    plans.value = []
  }
}

const openDialog = (row?: Tenant) => {
  editingId.value = row?.id || null
  if (row) {
    Object.assign(form, {
      name: row.name,
      contactName: row.contactName,
      contactPhone: row.contactPhone,
      email: row.email || '',
      address: row.address || '',
      planId: row.planId || null,
      mallEnabled: !!row.mallEnabled,
      listImage: (row as any).theme?.listImage || '',
    })
  } else {
    Object.assign(form, {
      name: '',
      contactName: '',
      contactPhone: '',
      email: '',
      address: '',
      planId: null,
      mallEnabled: false,
      listImage: '',
    })
  }
  void syncListImagePreviewUrl()
  dialogVisible.value = true
}

const handleSubmit = async () => {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    const submitData: any = { ...form }
    if (editingId.value) {
      await tenantApi.update(editingId.value, submitData)
      ElMessage.success('更新成功')
    } else {
      await tenantApi.create(submitData)
      ElMessage.success('创建成功')
    }
    dialogVisible.value = false
    loadData()
  } catch (e) {
    // ignore
  } finally {
    submitting.value = false
  }
}

const handleListImageSuccess = (response: any) => {
  form.listImage = response?.url || response?.path || ''
  void syncListImagePreviewUrl()
  ElMessage.success('图片上传成功')
}

const clearListImage = () => {
  form.listImage = ''
  listImagePreviewUrl.value = ''
}

const handleListImageError = () => {
  ElMessage.error('图片上传失败')
}

const toggleStatus = async (row: Tenant) => {
  const newStatus = row.status === 1 ? 0 : 1
  try {
    await tenantApi.updateStatus(row.id, newStatus)
    row.status = newStatus
    ElMessage.success('状态更新成功')
  } catch (e) {
    // ignore
  }
}

const toggleMallEnabled = async (row: Tenant) => {
  const nextValue = !row.mallEnabled
  try {
    await tenantApi.update(row.id, { mallEnabled: nextValue })
    row.mallEnabled = nextValue
    ElMessage.success(nextValue ? '商城已开启' : '商城已关闭')
  } catch (e) {
    // ignore
  }
}

const handleDelete = async (row: Tenant) => {
  await ElMessageBox.confirm(`确定删除商户 "${row.name}" 吗？`, '提示', { type: 'warning' })
  try {
    await tenantApi.delete(row.id)
    ElMessage.success('删除成功')
    loadData()
  } catch (e) {
    // ignore
  }
}

const viewInvitees = async (row: Tenant) => {
  currentTenant.value = row
  inviteeDialogVisible.value = true
  loadingInvitees.value = true
  try {
    const res = await fetch(`${API_BASE}/api/platform/tenant/${row.id}/invitees`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('platform_token') || ''}`,
      },
    })
    const data = await res.json()
    inviteeList.value = data.list || []
    inviteeStats.value.total = data.total || 0
  } catch (e) {
    ElMessage.error('加载邀请商家列表失败')
    inviteeList.value = []
    inviteeStats.value.total = 0
  } finally {
    loadingInvitees.value = false
  }
}

const viewTenantDetail = (id: number) => {
  ElMessage.info('查看商户详情功能开发中')
  // TODO: 跳转到商户详情页或打开详情弹窗
}

onMounted(() => {
  loadData()
  loadPlans()
})
</script>
