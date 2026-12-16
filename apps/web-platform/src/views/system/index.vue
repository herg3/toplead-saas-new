<template>
  <div class="system-page">
    <el-row :gutter="20">
      <!-- 基础设置 -->
      <el-col :span="12">
        <div class="page-container">
          <div class="page-header">
            <h3 class="page-title">基础设置</h3>
          </div>
          <el-form :model="basicForm" label-width="120px">
            <el-form-item label="平台名称">
              <el-input v-model="basicForm.platformName" />
            </el-form-item>
            <el-form-item label="联系邮箱">
              <el-input v-model="basicForm.contactEmail" />
            </el-form-item>
            <el-form-item label="联系电话">
              <el-input v-model="basicForm.contactPhone" />
            </el-form-item>
            <el-form-item label="备案号">
              <el-input v-model="basicForm.icpNo" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="saveBasic">保存</el-button>
            </el-form-item>
          </el-form>
        </div>
      </el-col>

      <!-- 默认配置 -->
      <el-col :span="12">
        <div class="page-container">
          <div class="page-header">
            <h3 class="page-title">默认配置</h3>
          </div>
          <el-form :model="defaultForm" label-width="120px">
            <el-form-item label="默认套餐">
              <el-select v-model="defaultForm.defaultPlanId" style="width: 100%;" :teleported="false">
                <el-option v-for="plan in plans" :key="plan.id" :label="plan.displayName" :value="plan.id" />
              </el-select>
            </el-form-item>
            <el-form-item label="试用天数">
              <el-input-number v-model="defaultForm.trialDays" :min="0" :max="90" />
            </el-form-item>
            <el-form-item label="自动审核">
              <el-switch v-model="defaultForm.autoAudit" />
              <span class="tip">开启后主题变更将自动通过</span>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="saveDefault">保存</el-button>
            </el-form-item>
          </el-form>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="20" style="margin-top: 20px;">
      <!-- 短信配置 -->
      <el-col :span="12">
        <div class="page-container">
          <div class="page-header">
            <h3 class="page-title">短信配置</h3>
          </div>
          <el-form :model="smsForm" label-width="120px">
            <el-form-item label="服务商">
              <el-select v-model="smsForm.provider" style="width: 100%;" :teleported="false">
                <el-option label="阿里云" value="aliyun" />
                <el-option label="腾讯云" value="tencent" />
              </el-select>
            </el-form-item>
            <el-form-item label="AccessKey">
              <el-input v-model="smsForm.accessKey" type="password" show-password />
            </el-form-item>
            <el-form-item label="SecretKey">
              <el-input v-model="smsForm.secretKey" type="password" show-password />
            </el-form-item>
            <el-form-item label="签名">
              <el-input v-model="smsForm.signName" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="saveSms">保存</el-button>
              <el-button @click="testSms">测试发送</el-button>
            </el-form-item>
          </el-form>
        </div>
      </el-col>

      <!-- 存储配置 -->
      <el-col :span="12">
        <div class="page-container">
          <div class="page-header">
            <h3 class="page-title">存储配置</h3>
          </div>
          <el-form :model="storageForm" label-width="120px">
            <el-form-item label="存储类型">
              <el-select v-model="storageForm.type" style="width: 100%;" :teleported="false">
                <el-option label="本地存储" value="local" />
                <el-option label="阿里云OSS" value="aliyun" />
                <el-option label="腾讯云COS" value="tencent" />
              </el-select>
            </el-form-item>
            <template v-if="storageForm.type !== 'local'">
              <el-form-item label="Bucket">
                <el-input v-model="storageForm.bucket" />
              </el-form-item>
              <el-form-item label="Region">
                <el-input v-model="storageForm.region" />
              </el-form-item>
              <el-form-item label="AccessKey">
                <el-input v-model="storageForm.accessKey" type="password" show-password />
              </el-form-item>
              <el-form-item label="SecretKey">
                <el-input v-model="storageForm.secretKey" type="password" show-password />
              </el-form-item>
            </template>
            <el-form-item>
              <el-button type="primary" @click="saveStorage">保存</el-button>
            </el-form-item>
          </el-form>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { subscriptionApi } from '@/api'
import type { SubscriptionPlan } from '@/types'

const plans = ref<SubscriptionPlan[]>([])

const basicForm = reactive({
  platformName: '动境',
  contactEmail: 'support@dongjing.com',
  contactPhone: '400-888-8888',
  icpNo: '京ICP备xxxxxxxx号',
})

const defaultForm = reactive({
  defaultPlanId: 1,
  trialDays: 7,
  autoAudit: false,
})

const smsForm = reactive({
  provider: 'aliyun',
  accessKey: '',
  secretKey: '',
  signName: '动境',
})

const storageForm = reactive({
  type: 'local',
  bucket: '',
  region: '',
  accessKey: '',
  secretKey: '',
})

const loadPlans = async () => {
  try {
    const res = await subscriptionApi.getPlans({ pageSize: 100 })
    plans.value = res.items
  } catch (e) {
    // ignore
  }
}

const saveBasic = () => {
  // TODO: 调用API保存
  ElMessage.success('基础设置保存成功')
}

const saveDefault = () => {
  // TODO: 调用API保存
  ElMessage.success('默认配置保存成功')
}

const saveSms = () => {
  // TODO: 调用API保存
  ElMessage.success('短信配置保存成功')
}

const testSms = () => {
  // TODO: 调用测试发送API
  ElMessage.info('测试短信已发送')
}

const saveStorage = () => {
  // TODO: 调用API保存
  ElMessage.success('存储配置保存成功')
}

onMounted(() => {
  loadPlans()
})
</script>

<style scoped lang="scss">
.system-page {
  .tip {
    margin-left: 12px;
    font-size: 12px;
    color: var(--text-muted);
  }
}
</style>
