<template>
  <div class="page-container">
    <div class="page-header">
      <h3 class="page-title">套餐设置</h3>
      <el-button type="primary" @click="openDialog()">
        <el-icon><Plus /></el-icon>新建套餐
      </el-button>
    </div>

    <!-- 表格 -->
    <el-table :data="tableData" v-loading="loading" stripe>
      <el-table-column prop="id" label="ID" width="80" />
      <el-table-column prop="name" label="套餐标识" width="120" />
      <el-table-column prop="displayName" label="显示名称" width="150" />
      <el-table-column prop="price" label="月价格" width="100">
        <template #default="{ row }">
          ¥{{ Number(row.price ?? 0).toFixed(2) }}
        </template>
      </el-table-column>
      <el-table-column prop="yearlyPrice" label="年价格" width="100">
        <template #default="{ row }">
          {{ row.yearlyPrice ? `¥${Number(row.yearlyPrice ?? 0).toFixed(2)}` : '-' }}
        </template>
      </el-table-column>
      <el-table-column prop="maxUsers" label="用户上限" width="100" />
      <el-table-column prop="maxCourses" label="课程上限" width="100" />
      <el-table-column prop="maxCoaches" label="教练上限" width="100" />
      <el-table-column prop="commissionRate" label="抽佣比例" width="100">
        <template #default="{ row }">
          {{ (Number(row.commissionRate ?? 0) * 100).toFixed(1) }}%
        </template>
      </el-table-column>
      <el-table-column label="状态" width="80">
        <template #default="{ row }">
          <el-tag :type="row.status === 1 ? 'success' : 'info'">
            {{ row.status === 1 ? '启用' : '禁用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="120" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link @click="openDialog(row)">编辑</el-button>
          <el-button type="danger" link @click="handleDelete(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <!-- 弹窗 -->
    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑套餐' : '新建套餐'" width="600px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="套餐标识" prop="name">
          <el-input v-model="form.name" placeholder="如: BASIC / PRO / ENTERPRISE" />
        </el-form-item>
        <el-form-item label="显示名称" prop="displayName">
          <el-input v-model="form.displayName" placeholder="如: 基础版 / 专业版" />
        </el-form-item>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="月价格" prop="price">
              <el-input-number v-model="form.price" :min="0" :precision="2" style="width: 100%;" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="年价格" prop="yearlyPrice">
              <el-input-number v-model="form.yearlyPrice" :min="0" :precision="2" style="width: 100%;" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="8">
            <el-form-item label="用户上限" prop="maxUsers">
              <el-input-number v-model="form.maxUsers" :min="1" style="width: 100%;" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="课程上限" prop="maxCourses">
              <el-input-number v-model="form.maxCourses" :min="1" style="width: 100%;" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="教练上限" prop="maxCoaches">
              <el-input-number v-model="form.maxCoaches" :min="1" style="width: 100%;" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="抽佣比例" prop="commissionRate">
          <el-slider v-model="commissionPercent" :min="0" :max="10" :step="0.1" show-input />
        </el-form-item>
        <el-form-item label="功能特性" prop="features">
          <el-input v-model="form.features" type="textarea" :rows="3" placeholder="每行一个特性" />
        </el-form-item>
        <el-form-item label="状态" prop="status">
          <el-switch v-model="form.status" :active-value="1" :inactive-value="0" />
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
import { subscriptionApi } from '@/api'
import type { SubscriptionPlan } from '@/types'

const loading = ref(false)
const submitting = ref(false)
const dialogVisible = ref(false)
const formRef = ref<FormInstance>()
const editingId = ref<number | null>(null)

const tableData = ref<SubscriptionPlan[]>([])

const form = reactive({
  name: '',
  displayName: '',
  price: 0,
  yearlyPrice: 0,
  maxUsers: 100,
  maxCourses: 50,
  maxCoaches: 10,
  commissionRate: 0.02,
  features: '',
  status: 1,
  sortOrder: 0,
})

const commissionPercent = computed({
  get: () => form.commissionRate * 100,
  set: (val) => { form.commissionRate = val / 100 }
})

const rules: FormRules = {
  name: [{ required: true, message: '请输入套餐标识', trigger: 'blur' }],
  displayName: [{ required: true, message: '请输入显示名称', trigger: 'blur' }],
  price: [{ required: true, message: '请输入月价格', trigger: 'blur' }],
}

const loadData = async () => {
  loading.value = true
  try {
    const res = await subscriptionApi.getPlans({ pageSize: 100 })
    tableData.value = res.list || res.items || []
  } catch (e) {
    tableData.value = []
  } finally {
    loading.value = false
  }
}

const openDialog = (row?: SubscriptionPlan) => {
  editingId.value = row?.id || null
  if (row) {
    Object.assign(form, {
      name: row.name,
      displayName: row.displayName,
      price: row.price,
      yearlyPrice: row.yearlyPrice || 0,
      maxUsers: row.maxUsers,
      maxCourses: row.maxCourses,
      maxCoaches: row.maxCoaches,
      commissionRate: row.commissionRate,
      features: row.features || '',
      status: row.status,
      sortOrder: row.sortOrder,
    })
  } else {
    Object.assign(form, {
      name: '',
      displayName: '',
      price: 0,
      yearlyPrice: 0,
      maxUsers: 100,
      maxCourses: 50,
      maxCoaches: 10,
      commissionRate: 0.02,
      features: '',
      status: 1,
      sortOrder: 0,
    })
  }
  dialogVisible.value = true
}

const handleSubmit = async () => {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    if (editingId.value) {
      await subscriptionApi.updatePlan(editingId.value, form)
      ElMessage.success('更新成功')
    } else {
      await subscriptionApi.createPlan(form)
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

const handleDelete = async (row: SubscriptionPlan) => {
  await ElMessageBox.confirm(`确定删除套餐 "${row.displayName}" 吗？`, '提示', { type: 'warning' })
  try {
    await subscriptionApi.deletePlan(row.id)
    ElMessage.success('删除成功')
    loadData()
  } catch (e) {
    // ignore
  }
}

onMounted(() => {
  loadData()
})
</script>
