<template>
  <div class="settings-page">
    <el-tabs v-model="activeTab" class="settings-tabs">
      <!-- 基本信息 -->
      <el-tab-pane label="基本信息" name="basic">
        <el-card shadow="never">
          <el-form :model="basicForm" :rules="basicRules" ref="basicFormRef" label-width="120px">
            <el-form-item label="店铺名称" prop="name">
              <el-input v-model="basicForm.name" placeholder="请输入店铺名称" maxlength="30" show-word-limit />
            </el-form-item>

            <el-form-item label="店铺类型" prop="type">
              <el-select v-model="basicForm.type" placeholder="请选择店铺类型">
                <el-option label="健身房" value="GYM" />
                <el-option label="瑜伽馆" value="YOGA" />
                <el-option label="舞蹈室" value="DANCE" />
                <el-option label="游泳馆" value="SWIM" />
                <el-option label="综合健身" value="COMPREHENSIVE" />
              </el-select>
            </el-form-item>

            <el-form-item label="联系电话" prop="phone">
              <el-input v-model="basicForm.phone" placeholder="请输入联系电话" />
            </el-form-item>

            <el-form-item label="店铺地址" prop="address">
              <el-input v-model="basicForm.address" placeholder="请输入详细地址">
                <template #append>
                  <el-button @click="handleSelectLocation">
                    <el-icon><Location /></el-icon>
                    选择位置
                  </el-button>
                </template>
              </el-input>
            </el-form-item>

            <el-form-item label="经纬度">
              <div class="location-info">
                <span v-if="basicForm.latitude && basicForm.longitude">
                  {{ basicForm.latitude }}, {{ basicForm.longitude }}
                </span>
                <span v-else class="text-gray">未设置</span>
              </div>
            </el-form-item>

            <el-form-item label="店铺简介" prop="description">
              <el-input
                v-model="basicForm.description"
                type="textarea"
                :rows="4"
                placeholder="请输入店铺简介"
                maxlength="500"
                show-word-limit
              />
            </el-form-item>

            <el-form-item label="邀请码">
              <div class="invite-code-card">
                <div class="invite-code-display" v-if="basicForm.inviteCode">
                  <span class="code-text">{{ basicForm.inviteCode }}</span>
                  <el-button link type="primary" @click="copyInviteCode">复制</el-button>
                </div>
                <div v-else class="text-gray">加载中...</div>
                <div class="invite-hint">将该邀请码分享给其他商家，对方入驻时填写可享受优先审核通道</div>
              </div>
            </el-form-item>

            <el-form-item label="营业执照">
              <el-upload
                class="license-uploader"
                action="#"
                :auto-upload="false"
                :show-file-list="false"
                :on-change="handleLicenseChange"
                accept="image/*"
              >
                <div v-if="basicForm.licenseUrl || licensePreviewUrl" class="license-preview">
                  <img :src="licensePreviewUrl" alt="营业执照" />
                  <div class="preview-mask">
                    <el-icon><Plus /></el-icon>
                    <span>更换</span>
                  </div>
                </div>
                <div v-else class="license-placeholder">
                  <el-icon><Plus /></el-icon>
                  <span>上传营业执照</span>
                </div>
              </el-upload>
            </el-form-item>

            <el-form-item>
              <el-button type="primary" :loading="saving" @click="handleSaveBasic">保存</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-tab-pane>

      <!-- 营业时间 -->
      <el-tab-pane label="营业时间" name="hours">
        <el-card shadow="never">
          <div class="business-hours">
            <div class="hours-header">
              <el-switch v-model="hoursForm.enabled" active-text="启用营业时间限制" />
            </div>

            <div v-if="hoursForm.enabled" class="hours-list">
              <div v-for="(day, index) in weekDays" :key="index" class="hours-item">
                <div class="day-label">{{ day }}</div>
                <el-switch v-model="hoursForm.days[index].enabled" />
                <template v-if="hoursForm.days[index].enabled">
                  <el-time-picker
                    v-model="hoursForm.days[index].openTime"
                    format="HH:mm"
                    placeholder="开始时间"
                  />
                  <span class="time-separator">至</span>
                  <el-time-picker
                    v-model="hoursForm.days[index].closeTime"
                    format="HH:mm"
                    placeholder="结束时间"
                  />
                </template>
                <span v-else class="day-closed">休息</span>
              </div>
            </div>

            <div class="hours-actions">
              <el-button type="primary" :loading="saving" @click="handleSaveHours">保存</el-button>
              <el-button @click="applyToAll">应用到所有工作日</el-button>
            </div>
          </div>
        </el-card>
      </el-tab-pane>

      <!-- 预约规则 -->
      <el-tab-pane label="预约规则" name="booking">
        <el-card shadow="never">
          <el-form :model="bookingForm" label-width="180px" class="booking-form">
            <el-divider content-position="left">预约设置</el-divider>

            <el-form-item label="提前预约时间">
              <el-input-number v-model="bookingForm.advanceBookingHours" :min="0" :max="168" />
              <span class="form-unit">小时前可预约</span>
            </el-form-item>

            <el-form-item label="最晚预约时间">
              <el-input-number v-model="bookingForm.latestBookingHours" :min="0" :max="24" />
              <span class="form-unit">小时前截止预约</span>
            </el-form-item>

            <el-form-item label="单日预约上限">
              <el-input-number v-model="bookingForm.dailyBookingLimit" :min="0" :max="10" />
              <span class="form-unit">节课/天（0表示不限）</span>
            </el-form-item>

            <el-form-item label="单周预约上限">
              <el-input-number v-model="bookingForm.weeklyBookingLimit" :min="0" :max="50" />
              <span class="form-unit">节课/周（0表示不限）</span>
            </el-form-item>

            <el-divider content-position="left">取消设置</el-divider>

            <el-form-item label="允许取消预约">
              <el-switch v-model="bookingForm.allowCancel" />
            </el-form-item>

            <el-form-item v-if="bookingForm.allowCancel" label="取消截止时间">
              <el-input-number v-model="bookingForm.cancelDeadlineHours" :min="0" :max="48" />
              <span class="form-unit">小时前可取消</span>
            </el-form-item>

            <el-form-item v-if="bookingForm.allowCancel" label="每日取消上限">
              <el-input-number v-model="bookingForm.dailyCancelLimit" :min="0" :max="5" />
              <span class="form-unit">次/天（0表示不限）</span>
            </el-form-item>

            <el-divider content-position="left">惩罚设置</el-divider>

            <el-form-item label="爽约惩罚">
              <el-switch v-model="bookingForm.enablePenalty" />
            </el-form-item>

            <el-form-item v-if="bookingForm.enablePenalty" label="爽约扣除课时">
              <el-input-number v-model="bookingForm.penaltyAmount" :min="0" :max="5" :step="1" />
              <span class="form-unit">次卡课时（整数）</span>
            </el-form-item>

            <el-form-item v-if="bookingForm.enablePenalty" label="月度爽约上限">
              <el-input-number v-model="bookingForm.monthlyNoShowLimit" :min="1" :max="10" />
              <span class="form-unit">次（超过将限制预约）</span>
            </el-form-item>

            <el-divider content-position="left">签到规则</el-divider>

            <el-form-item label="提前签到时间">
              <el-input-number v-model="bookingForm.checkInAdvanceMinutes" :min="0" :max="180" />
              <span class="form-unit">分钟，开课前可签到</span>
            </el-form-item>

            <el-form-item label="迟到签到宽限">
              <el-input-number v-model="bookingForm.lateCheckInGraceMinutes" :min="0" :max="180" />
              <span class="form-unit">分钟，开课后仍允许签到</span>
            </el-form-item>

            <el-form-item>
              <el-button type="primary" :loading="saving" @click="handleSaveBooking">保存</el-button>
              <el-button @click="resetBookingForm">重置为默认</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-tab-pane>

      <!-- 通知设置 -->
      <el-tab-pane label="通知设置" name="notification">
        <el-card shadow="never">
          <el-form :model="notifyForm" label-width="160px">
            <el-divider content-position="left">预约通知</el-divider>

            <el-form-item label="预约成功通知">
              <el-switch v-model="notifyForm.bookingSuccess" />
              <span class="form-desc">用户预约成功后发送通知</span>
            </el-form-item>

            <el-form-item label="预约取消通知">
              <el-switch v-model="notifyForm.bookingCancel" />
              <span class="form-desc">用户取消预约后发送通知</span>
            </el-form-item>

            <el-form-item label="课前提醒">
              <el-switch v-model="notifyForm.courseReminder" />
              <span class="form-desc">课程开始前发送提醒</span>
            </el-form-item>

            <el-form-item v-if="notifyForm.courseReminder" label="提醒时间">
              <el-select v-model="notifyForm.reminderTime">
                <el-option label="提前30分钟" :value="30" />
                <el-option label="提前1小时" :value="60" />
                <el-option label="提前2小时" :value="120" />
                <el-option label="提前1天" :value="1440" />
              </el-select>
            </el-form-item>

            <el-divider content-position="left">会员通知</el-divider>

            <el-form-item label="会员卡到期提醒">
              <el-switch v-model="notifyForm.cardExpiring" />
              <span class="form-desc">会员卡即将到期时发送提醒</span>
            </el-form-item>

            <el-form-item v-if="notifyForm.cardExpiring" label="提前提醒天数">
              <el-input-number v-model="notifyForm.cardExpiringDays" :min="1" :max="30" />
              <span class="form-unit">天</span>
            </el-form-item>

            <el-form-item label="课时不足提醒">
              <el-switch v-model="notifyForm.lowBalance" />
              <span class="form-desc">剩余课时不足时发送提醒</span>
            </el-form-item>

            <el-form-item v-if="notifyForm.lowBalance" label="提醒阈值">
              <el-input-number v-model="notifyForm.lowBalanceThreshold" :min="1" :max="10" />
              <span class="form-unit">节课</span>
            </el-form-item>

            <el-divider content-position="left">营销通知</el-divider>

            <el-form-item label="活动推送">
              <el-switch v-model="notifyForm.promotion" />
              <span class="form-desc">推送优惠活动信息</span>
            </el-form-item>

            <el-form-item label="新课上线通知">
              <el-switch v-model="notifyForm.newCourse" />
              <span class="form-desc">新课程上线时通知会员</span>
            </el-form-item>

            <el-form-item>
              <el-button type="primary" :loading="saving" @click="handleSaveNotify">保存</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-tab-pane>

      <!-- 支付配置 -->
      <el-tab-pane label="支付配置" name="payment">
        <el-card shadow="never">
          <el-alert
            title="支付配置需要提供微信支付商户信息，配置后需要审核通过才能使用"
            type="info"
            :closable="false"
            show-icon
            style="margin-bottom: 24px"
          />

          <el-form :model="paymentForm" :rules="paymentRules" ref="paymentFormRef" label-width="160px">
            <el-form-item label="微信支付商户号" prop="mchId">
              <el-input v-model="paymentForm.mchId" placeholder="请输入商户号" />
            </el-form-item>

            <el-form-item label="API密钥" prop="apiKey">
              <el-input v-model="paymentForm.apiKey" type="password" placeholder="请输入API密钥" show-password />
            </el-form-item>

            <el-form-item label="证书序列号" prop="serialNo">
              <el-input v-model="paymentForm.serialNo" placeholder="请输入证书序列号" />
            </el-form-item>

            <el-form-item label="商户私钥">
              <el-upload
                class="key-uploader"
                action="#"
                :auto-upload="false"
                :show-file-list="false"
                :on-change="handlePrivateKeyChange"
                accept=".pem"
              >
                <el-button type="info">
                  <el-icon><Upload /></el-icon>
                  {{ paymentForm.privateKeyUploaded ? '重新上传' : '上传私钥文件' }}
                </el-button>
              </el-upload>
              <span v-if="paymentForm.privateKeyUploaded" class="upload-status success">
                <el-icon><CircleCheck /></el-icon>
                已上传
              </span>
            </el-form-item>

            <el-form-item label="平台证书">
              <el-upload
                class="key-uploader"
                action="#"
                :auto-upload="false"
                :show-file-list="false"
                :on-change="handleCertChange"
                accept=".pem"
              >
                <el-button type="info">
                  <el-icon><Upload /></el-icon>
                  {{ paymentForm.certUploaded ? '重新上传' : '上传证书文件' }}
                </el-button>
              </el-upload>
              <span v-if="paymentForm.certUploaded" class="upload-status success">
                <el-icon><CircleCheck /></el-icon>
                已上传
              </span>
            </el-form-item>

            <el-divider />

            <el-form-item label="支付状态">
              <el-tag :type="paymentForm.status === 'ACTIVE' ? 'success' : paymentForm.status === 'PENDING' ? 'warning' : 'info'">
                {{ paymentStatusText }}
              </el-tag>
            </el-form-item>

            <el-form-item>
              <el-button type="primary" :loading="saving" @click="handleSavePayment">保存配置</el-button>
              <el-button v-if="paymentForm.status === 'ACTIVE'" @click="handleTestPayment">测试支付</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-tab-pane>
      <!-- 修改密码 -->
      <el-tab-pane label="修改密码" name="password">
        <el-card shadow="never">
          <el-form ref="passwordFormRef" :model="passwordForm" :rules="passwordRules" label-width="120px" class="password-form">
            <el-form-item label="当前密码" prop="currentPassword">
              <el-input v-model="passwordForm.currentPassword" type="password" placeholder="请输入当前密码" show-password />
            </el-form-item>
            <el-form-item label="新密码" prop="newPassword">
              <el-input v-model="passwordForm.newPassword" type="password" placeholder="请输入新密码" show-password />
            </el-form-item>
            <el-form-item label="确认新密码" prop="confirmPassword">
              <el-input v-model="passwordForm.confirmPassword" type="password" placeholder="请再次输入新密码" show-password />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="saving" @click="handleChangePassword">保存</el-button>
              <el-button @click="resetPasswordForm">重置</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <!-- 地图选择弹窗 -->
    <el-dialog v-model="mapDialogVisible" title="选择位置" width="800px">
      <div class="map-container">
        <div class="map-search">
          <el-input v-model="mapSearchKeyword" placeholder="搜索地址" @keyup.enter="handleMapSearch">
            <template #append>
              <el-button @click="handleMapSearch">搜索</el-button>
            </template>
          </el-input>
        </div>
        <div class="map-placeholder">
          <el-icon><Location /></el-icon>
          <p>地图组件区域</p>
          <p class="map-tip">实际项目中接入腾讯地图或高德地图</p>
        </div>
      </div>
      <template #footer>
        <el-button @click="mapDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="confirmLocation">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, type FormInstance, type FormRules, type UploadFile } from 'element-plus'
import { Location, Plus, Upload, CircleCheck } from '@element-plus/icons-vue'
import { authApi, bookingSettingsApi, settingsApi, type BusinessHourDay, type BusinessHoursConfig } from '@/api'
import { resolvePublicAssetUrl, resolveSignedUploadUrl } from '@/utils/signed-upload-url'

// 当前激活的Tab
const initialTab = new URLSearchParams(window.location.search).get('tab')
const activeTab = ref(initialTab === 'password' ? 'password' : 'basic')

// 保存状态
const saving = ref(false)

// 星期数组
const weekDays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

// ==================== 基本信息 ====================
const basicFormRef = ref<FormInstance>()
const basicForm = reactive({
  name: '跃顶TOPLEAD',
  type: 'COMPREHENSIVE',
  phone: '400-888-8888',
  address: '',
  latitude: 0,
  longitude: 0,
  description: '',
  licenseUrl: '',
  inviteCode: '',
})
const licensePreviewUrl = ref('')

const basicRules: FormRules = {
  name: [{ required: true, message: '请输入店铺名称', trigger: 'blur' }],
  type: [{ required: true, message: '请选择店铺类型', trigger: 'change' }],
  phone: [{ required: true, message: '请输入联系电话', trigger: 'blur' }],
  address: [{ required: true, message: '请输入店铺地址', trigger: 'blur' }],
}

const handleLicenseChange = (file: UploadFile) => {
  if (file.raw) {
    licensePreviewUrl.value = URL.createObjectURL(file.raw)
  }
}

const syncLicensePreviewUrl = async () => {
  try {
    licensePreviewUrl.value = await resolveSignedUploadUrl(basicForm.licenseUrl, '')
  } catch {
    licensePreviewUrl.value = resolvePublicAssetUrl(basicForm.licenseUrl, '')
  }
}

const handleSaveBasic = async () => {
  if (!basicFormRef.value) return
  await basicFormRef.value.validate(async (valid) => {
    if (valid) {
      saving.value = true
      try {
        await new Promise(resolve => setTimeout(resolve, 1000))
        ElMessage.success('基本信息保存成功')
      } finally {
        saving.value = false
      }
    }
  })
}

// ==================== 营业时间 ====================
const hoursForm = reactive({
  enabled: true,
  days: weekDays.map((_, index) => ({
    enabled: index < 5, // 默认周一到周五营业
    openTime: new Date(2024, 0, 1, 9, 0),
    closeTime: new Date(2024, 0, 1, 21, 0),
  })),
})

const uiIndexToDayOfWeek = (index: number) => (index + 1) % 7
const dayOfWeekToUiIndex = (dayOfWeek: number) => (dayOfWeek === 0 ? 6 : dayOfWeek - 1)

const parseTime = (value?: string) => {
  const [hour = 9, minute = 0] = String(value || '09:00')
    .split(':')
    .map(item => Number(item))

  return new Date(2024, 0, 1, Number.isFinite(hour) ? hour : 9, Number.isFinite(minute) ? minute : 0)
}

const formatTime = (value: Date | string) => {
  if (value instanceof Date) {
    const hour = String(value.getHours()).padStart(2, '0')
    const minute = String(value.getMinutes()).padStart(2, '0')
    return `${hour}:${minute}`
  }

  const matched = String(value || '').match(/^(\d{1,2}):(\d{1,2})/)
  if (!matched) return '09:00'
  return `${matched[1].padStart(2, '0')}:${matched[2].padStart(2, '0')}`
}

const syncHoursForm = (config?: Partial<BusinessHoursConfig>) => {
  if (!config) return
  if (typeof config.enabled === 'boolean') {
    hoursForm.enabled = config.enabled
  }

  if (!Array.isArray(config.days)) return
  config.days.forEach((item: BusinessHourDay) => {
    const index = dayOfWeekToUiIndex(Number(item.dayOfWeek))
    if (index < 0 || index >= hoursForm.days.length) return

    hoursForm.days[index].enabled = Boolean(item.enabled)
    hoursForm.days[index].openTime = parseTime(item.openTime)
    hoursForm.days[index].closeTime = parseTime(item.closeTime)
  })
}

const buildHoursPayload = (): BusinessHoursConfig => ({
  enabled: Boolean(hoursForm.enabled),
  days: hoursForm.days.map((day, index) => ({
    dayOfWeek: uiIndexToDayOfWeek(index),
    enabled: Boolean(day.enabled),
    openTime: formatTime(day.openTime),
    closeTime: formatTime(day.closeTime),
  })),
})

const applyToAll = () => {
  const firstDay = hoursForm.days[0]
  hoursForm.days.forEach((day, index) => {
    if (index > 0 && index < 5) {
      day.enabled = firstDay.enabled
      day.openTime = new Date(firstDay.openTime)
      day.closeTime = new Date(firstDay.closeTime)
    }
  })
  ElMessage.success('已应用到周一至周五')
}

const handleSaveHours = async () => {
  saving.value = true
  try {
    await settingsApi.updateBusinessHours(buildHoursPayload())
    syncHoursForm(await settingsApi.getBusinessHours())
    ElMessage.success('营业时间保存成功')
  } finally {
    saving.value = false
  }
}

// ==================== 预约规则 ====================
const DEFAULT_BOOKING_FORM = {
  advanceBookingHours: 24,
  latestBookingHours: 2,
  dailyBookingLimit: 3,
  weeklyBookingLimit: 10,
  checkInAdvanceMinutes: 30,
  lateCheckInGraceMinutes: 30,
  allowCancel: true,
  cancelDeadlineHours: 2,
  dailyCancelLimit: 1,
  enablePenalty: true,
  penaltyAmount: 1,
  monthlyNoShowLimit: 3,
}

const bookingForm = reactive({
  ...DEFAULT_BOOKING_FORM,
})

const resetBookingForm = () => {
  Object.assign(bookingForm, DEFAULT_BOOKING_FORM)
  ElMessage.success('已重置为默认设置')
}

const handleSaveBooking = async () => {
  saving.value = true
  try {
    await new Promise(resolve => setTimeout(resolve, 1000))
    ElMessage.success('预约规则保存成功')
  } finally {
    saving.value = false
  }
}

// ==================== 通知设置 ====================
const notifyForm = reactive({
  bookingSuccess: true,
  bookingCancel: true,
  courseReminder: true,
  reminderTime: 60,
  cardExpiring: true,
  cardExpiringDays: 7,
  lowBalance: true,
  lowBalanceThreshold: 3,
  promotion: false,
  newCourse: true,
})

const handleSaveNotify = async () => {
  saving.value = true
  try {
    await new Promise(resolve => setTimeout(resolve, 1000))
    ElMessage.success('通知设置保存成功')
  } finally {
    saving.value = false
  }
}

// ==================== 支付配置 ====================
const paymentFormRef = ref<FormInstance>()
const paymentForm = reactive({
  mchId: '',
  apiKey: '',
  serialNo: '',
  privateKeyUploaded: false,
  certUploaded: false,
  status: 'INACTIVE' as 'INACTIVE' | 'PENDING' | 'ACTIVE',
})

const paymentRules: FormRules = {
  mchId: [{ required: true, message: '请输入商户号', trigger: 'blur' }],
  apiKey: [{ required: true, message: '请输入API密钥', trigger: 'blur' }],
  serialNo: [{ required: true, message: '请输入证书序列号', trigger: 'blur' }],
}

const paymentStatusText = computed(() => {
  const map = {
    INACTIVE: '未配置',
    PENDING: '审核中',
    ACTIVE: '已启用',
  }
  return map[paymentForm.status]
})

const handlePrivateKeyChange = (file: UploadFile) => {
  if (file.raw) {
    paymentForm.privateKeyUploaded = true
    ElMessage.success('私钥文件已上传')
  }
}

const handleCertChange = (file: UploadFile) => {
  if (file.raw) {
    paymentForm.certUploaded = true
    ElMessage.success('证书文件已上传')
  }
}

const handleSavePayment = async () => {
  if (!paymentFormRef.value) return
  await paymentFormRef.value.validate(async (valid) => {
    if (valid) {
      if (!paymentForm.privateKeyUploaded || !paymentForm.certUploaded) {
        ElMessage.warning('请上传私钥和证书文件')
        return
      }
      saving.value = true
      try {
        await new Promise(resolve => setTimeout(resolve, 1500))
        paymentForm.status = 'PENDING'
        ElMessage.success('支付配置已提交审核')
      } finally {
        saving.value = false
      }
    }
  })
}

const handleTestPayment = () => {
  ElMessage.info('正在发起测试支付...')
}

// ==================== 地图选择 ====================
const mapDialogVisible = ref(false)
const mapSearchKeyword = ref('')

const handleSelectLocation = () => {
  mapDialogVisible.value = true
}

const handleMapSearch = () => {
  ElMessage.info('搜索: ' + mapSearchKeyword.value)
}

const confirmLocation = () => {
  basicForm.latitude = 39.9042
  basicForm.longitude = 116.4074
  basicForm.address = '北京市东城区王府井大街'
  mapDialogVisible.value = false
  ElMessage.success('位置已选择')
}

// ==================== 邀请码复制 ====================
const copyInviteCode = () => {
  if (!basicForm.inviteCode) return
  navigator.clipboard.writeText(basicForm.inviteCode).then(() => {
    ElMessage.success('邀请码已复制到剪贴板')
  }).catch(() => {
    // 兼容不支持 clipboard API 的场景
    const input = document.createElement('input')
    input.value = basicForm.inviteCode
    document.body.appendChild(input)
    input.select()
    document.execCommand('copy')
    document.body.removeChild(input)
    ElMessage.success('邀请码已复制')
  })
}

// ==================== 修改密码 ====================
const passwordFormRef = ref<FormInstance>()
const passwordForm = reactive({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
})

const validateConfirmPassword = (_rule: unknown, value: string, callback: (error?: Error) => void) => {
  if (value !== passwordForm.newPassword) {
    callback(new Error('两次输入的新密码不一致'))
    return
  }
  callback()
}

const passwordRules: FormRules = {
  currentPassword: [{ required: true, message: '请输入当前密码', trigger: 'blur' }],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, message: '新密码至少6位', trigger: 'blur' },
  ],
  confirmPassword: [
    { required: true, message: '请确认新密码', trigger: 'blur' },
    { validator: validateConfirmPassword, trigger: 'blur' },
  ],
}

const resetPasswordForm = () => {
  passwordForm.currentPassword = ''
  passwordForm.newPassword = ''
  passwordForm.confirmPassword = ''
  passwordFormRef.value?.clearValidate()
}

const handleChangePassword = async () => {
  const valid = await passwordFormRef.value?.validate().catch(() => false)
  if (!valid) return

  saving.value = true
  try {
    await authApi.changePassword({
      currentPassword: passwordForm.currentPassword,
      newPassword: passwordForm.newPassword,
    })
    resetPasswordForm()
    ElMessage.success('密码修改成功')
  } finally {
    saving.value = false
  }
}
// ==================== 初始化 ====================
const loadSettings = async () => {
  try {
    const res = await settingsApi.getSettings() as any
    if (res?.tenant) {
      const t = res.tenant
      basicForm.name = t.theme?.storeName || t.name || basicForm.name
      basicForm.phone = t.phone || basicForm.phone
      basicForm.address = t.address || basicForm.address
      basicForm.description = t.description || basicForm.description
      basicForm.latitude = t.latitude || 0
      basicForm.longitude = t.longitude || 0
      basicForm.inviteCode = t.inviteCode || ''
      basicForm.licenseUrl = t.licenseUrl || basicForm.licenseUrl
      await syncLicensePreviewUrl()
    }
    if (res?.bookingRules) {
      Object.assign(bookingForm, res.bookingRules)
    }
    if (res?.businessHours) {
      syncHoursForm(res.businessHours)
    }
    if (res?.notificationSettings) {
      Object.assign(notifyForm, res.notificationSettings)
    }
  } catch (error) {
    console.error('加载设置失败', error)
  }
}

onMounted(() => {
  loadSettings()
})
</script>

<style scoped lang="scss">
.settings-page {
  :deep(.settings-tabs) {
    .el-tabs__header {
      margin-bottom: 20px;
    }

    .el-tabs__item {
      font-size: 15px;
    }
  }
}

.el-card {
  :deep(.el-card__body) {
    padding: 24px 32px;
  }
}

// 邀请码卡片
.invite-code-card {
  display: flex;
  flex-direction: column;
  gap: 8px;

  .invite-code-display {
    display: inline-flex;
    align-items: center;
    gap: 12px;
    background: #f8f9fb;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 10px 16px;

    .code-text {
      font-family: 'Courier New', monospace;
      font-size: 20px;
      font-weight: 700;
      letter-spacing: 4px;
      color: #111827;
    }
  }

  .invite-hint {
    font-size: 12px;
    color: #9ca3af;
    line-height: 1.5;
    max-width: 400px;
  }
}

// 基本信息
.location-info {
  color: #6b7280;
  font-family: monospace;
}

.text-gray {
  color: #9ca3af;
}

.license-uploader {
  :deep(.el-upload) {
    border: 2px dashed #e5e7eb;
    border-radius: 8px;
    cursor: pointer;
    transition: border-color 0.2s;

    &:hover {
      border-color: var(--el-color-primary);
    }
  }
}

.license-preview {
  width: 240px;
  height: 160px;
  position: relative;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 6px;
  }

  .preview-mask {
    position: absolute;
    inset: 0;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: white;
    border-radius: 6px;
    opacity: 0;
    transition: opacity 0.2s;

    .el-icon {
      font-size: 24px;
      margin-bottom: 4px;
    }
  }

  &:hover .preview-mask {
    opacity: 1;
  }
}

.license-placeholder {
  width: 240px;
  height: 160px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #9ca3af;

  .el-icon {
    font-size: 32px;
    margin-bottom: 8px;
  }
}

// 营业时间
.business-hours {
  .hours-header {
    margin-bottom: 24px;
  }

  .hours-list {
    display: flex;
    flex-direction: column;
    gap: 16px;
    margin-bottom: 24px;
  }

  .hours-item {
    display: flex;
    align-items: center;
    gap: 16px;

    .day-label {
      width: 50px;
      font-weight: 500;
      color: #374151;
    }

    .time-separator {
      color: #9ca3af;
    }

    .day-closed {
      color: #9ca3af;
      font-size: 14px;
    }

    :deep(.el-date-editor) {
      width: 140px;
    }
  }

  .hours-actions {
    display: flex;
    gap: 12px;
    padding-top: 16px;
    border-top: 1px solid #f3f4f6;
  }
}

// 预约规则
.booking-form {
  max-width: 600px;

  :deep(.el-divider__text) {
    font-weight: 600;
    color: #374151;
  }
}

.form-unit {
  margin-left: 12px;
  color: #6b7280;
  font-size: 14px;
}

.form-desc {
  margin-left: 16px;
  color: #9ca3af;
  font-size: 13px;
}

// 支付配置
.key-uploader {
  display: inline-block;
}

.upload-status {
  margin-left: 12px;
  font-size: 13px;
  display: inline-flex;
  align-items: center;
  gap: 4px;

  &.success {
    color: #10b981;
  }
}

// 地图选择
.map-container {
  .map-search {
    margin-bottom: 16px;
  }

  .map-placeholder {
    height: 400px;
    background: #f9fafb;
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: #9ca3af;

    .el-icon {
      font-size: 48px;
      margin-bottom: 16px;
    }

    p {
      margin: 0;
    }

    .map-tip {
      font-size: 13px;
      margin-top: 8px;
    }
  }
}

// 响应式
@media (max-width: 768px) {
  .el-card {
    :deep(.el-card__body) {
      padding: 16px;
    }
  }

  .hours-item {
    flex-wrap: wrap;
  }
}
</style>


