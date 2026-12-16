<template>
  <view class="page">
    <!-- Top Navigation -->
    <view class="topbar">
      <view class="topbar__inner">
        <view class="topbar__close" @tap="goBack">
          <text class="topbar__icon">&#xe5cd;</text>
        </view>
        <text class="topbar__title">MERCHANT ENROLLMENT</text>
        <view class="topbar__spacer"></view>
      </view>
    </view>

    <scroll-view scroll-y class="page__scroll">
      <view class="page__body">
        <!-- Step Progress -->
        <view class="steps">
          <view class="steps__line"></view>
          <view
            v-for="(step, idx) in steps"
            :key="step.key"
            class="steps__item"
          >
            <view
              class="steps__num"
              :class="{ 'steps__num--active': currentStep >= idx }"
            >
              <text class="steps__num-text">{{ String(idx + 1).padStart(2, '0') }}</text>
            </view>
            <text
              class="steps__label"
              :class="{ 'steps__label--active': currentStep >= idx }"
            >{{ step.label }}</text>
          </view>
        </view>

        <!-- Section: Identity -->
        <view class="section">
          <view class="section__head">
            <text class="section__title">IDENTITY</text>
            <view class="section__line"></view>
          </view>

          <view class="field">
            <text class="field__label">场馆名称 VENUE NAME</text>
            <view class="field__input-wrap">
              <input
                v-model="formData.name"
                class="field__input"
                maxlength="50"
                placeholder="输入您的场馆全称"
                placeholder-class="field__placeholder"
              />
              <view class="field__underline"></view>
            </view>
          </view>

          <view class="field">
            <text class="field__label">联系人 CONTACT</text>
            <view class="field__input-wrap">
              <input
                v-model="formData.contactName"
                class="field__input"
                maxlength="20"
                placeholder="负责人姓名"
                placeholder-class="field__placeholder"
              />
              <view class="field__underline"></view>
            </view>
          </view>

          <view class="field">
            <text class="field__label">联系电话 PHONE</text>
            <view class="field__input-wrap">
              <input
                v-model="formData.contactPhone"
                class="field__input"
                type="number"
                maxlength="11"
                placeholder="11位手机号码"
                placeholder-class="field__placeholder"
              />
              <view class="field__underline"></view>
            </view>
          </view>
        </view>

        <!-- Section: Location -->
        <view class="section">
          <view class="section__head">
            <text class="section__title">LOCATION</text>
            <view class="section__line"></view>
          </view>

          <view class="field">
            <text class="field__label">详细地址 DETAILED ADDRESS</text>
            <view class="field__input-row">
              <view class="field__input-wrap" style="flex:1">
                <input
                  v-model="formData.address"
                  class="field__input"
                  maxlength="100"
                  placeholder="点击选择位置或输入详细地址"
                  placeholder-class="field__placeholder"
                />
                <view class="field__underline"></view>
              </view>
              <view class="field__location-btn" @tap="chooseLocation">
                <text class="field__location-icon">&#xe0c8;</text>
              </view>
            </view>
          </view>
        </view>

        <!-- Section: Category -->
        <view class="section">
          <view class="section__head">
            <text class="section__title">CATEGORY</text>
            <view class="section__line"></view>
          </view>

          <view class="categories">
            <view
              v-for="cat in categories"
              :key="cat"
              class="cat"
              :class="{ 'cat--active': selectedCategories.includes(cat) }"
              @tap="toggleCategory(cat)"
            >
              <text class="cat__text">{{ cat }}</text>
            </view>
          </view>
        </view>

        <!-- Section: Credentials -->
        <view class="section">
          <view class="section__head">
            <text class="section__title">CREDENTIALS</text>
            <view class="section__line"></view>
          </view>

          <view class="uploads">
            <view class="upload" @tap="uploadLicense">
              <RemoteImage
                v-if="formData.businessLicense"
                :src="formData.businessLicense"
                class="upload__preview"
                mode="aspectFill"
                :download-http="false"
              />
              <view v-else class="upload__empty">
                <text class="upload__icon">&#xe439;</text>
                <text class="upload__label">营业执照上传</text>
              </view>
            </view>
            <view class="upload" @tap="uploadPhoto">
              <RemoteImage
                v-if="formData.venuePhoto"
                :src="formData.venuePhoto"
                class="upload__preview"
                mode="aspectFill"
                :download-http="false"
              />
              <view v-else class="upload__empty">
                <text class="upload__icon">&#xe413;</text>
                <text class="upload__label">场馆实拍图</text>
              </view>
            </view>
          </view>
        </view>

        <!-- Invite Code (Optional) -->
        <view class="section">
          <view class="section__head">
            <text class="section__title">INVITE CODE</text>
            <view class="section__line"></view>
          </view>

          <view v-if="!inviteVerified" class="invite">
            <view class="field__input-wrap" style="flex:1">
              <input
                v-model="formData.inviteCode"
                class="field__input"
                maxlength="12"
                placeholder="可选，输入邀请码可优先审核"
                placeholder-class="field__placeholder"
              />
              <view class="field__underline"></view>
            </view>
            <view
              v-if="formData.inviteCode"
              class="invite__btn"
              :class="{ 'invite__btn--disabled': verifyingCode }"
              @tap="verifyInviteCode"
            >
              <text class="invite__btn-text">{{ verifyingCode ? '验证中' : '验证' }}</text>
            </view>
          </view>
          <view v-else class="invite__ok">
            <text class="invite__ok-title">邀请码已验证 ✓</text>
            <text class="invite__ok-desc">邀请方：{{ inviterName }}</text>
          </view>
          <text v-if="inviteError" class="field__error">{{ inviteError }}</text>
          <text v-else class="field__hint">没有邀请码也可以直接申请。</text>
        </view>
      </view>
    </scroll-view>

    <!-- Fixed Bottom Submit -->
    <view class="bottom">
      <view class="merchant-agreement" @tap="toggleMerchantAgreed">
        <view class="merchant-agreement__check" :class="{ 'merchant-agreement__check--on': merchantAgreed }">
          <text v-if="merchantAgreed" class="merchant-agreement__tick">✓</text>
        </view>
        <text class="merchant-agreement__text">
          我已阅读并同意
          <text class="merchant-agreement__link" @tap.stop="openMerchantAgreement">《商家协议》</text>
        </text>
      </view>
      <view class="bottom__btn" :class="{ 'bottom__btn--loading': submitting }" @tap="handleSubmit">
        <text class="bottom__btn-text">{{ submitting ? '提交中...' : '提交申请 SUBMIT' }}</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import RemoteImage from '@/components/remote-image.vue'
import { getApiOrigin } from '@/services/api'

const submitting = ref(false)
const verifyingCode = ref(false)
const inviteVerified = ref(false)
const inviterName = ref('')
const inviteError = ref('')
const currentStep = ref(0)
const merchantAgreed = ref(false)

const steps = [
  { key: 'info', label: '基本信息' },
  { key: 'cert', label: '经营证件' },
  { key: 'submit', label: '申请提交' },
]

const categories = ['团课训练', '一对一私教', '瑜伽普拉提', '拳击格斗']
const selectedCategories = ref<string[]>([])

const formData = ref({
  name: '',
  contactName: '',
  contactPhone: '',
  address: '',
  businessLicense: '',
  venuePhoto: '',
  description: '',
  inviteCode: '',
})

const toggleCategory = (cat: string) => {
  const idx = selectedCategories.value.indexOf(cat)
  if (idx >= 0) {
    selectedCategories.value.splice(idx, 1)
  } else {
    selectedCategories.value.push(cat)
  }
}

const goBack = () => {
  const pages = getCurrentPages()
  if (pages.length > 1) {
    uni.navigateBack()
    return
  }
  uni.navigateTo({ url: '/pages/tenant-select/index' })
}

const chooseLocation = () => {
  // 微信选择位置
  uni.chooseLocation({
    success: (res) => {
      if (res.address) {
        formData.value.address = res.address
      }
    },
    fail: () => {},
  })
}

const verifyInviteCode = async () => {
  if (!formData.value.inviteCode.trim() || verifyingCode.value) return
  verifyingCode.value = true
  inviteError.value = ''

  try {
    const response: any = await uni.request({
      url: `${getApiOrigin()}/api/tenant/public/verify-invite`,
      method: 'POST',
      data: { inviteCode: formData.value.inviteCode.trim() },
    })
    const payload = Array.isArray(response) ? response[1]?.data : response?.data
    if (payload?.valid) {
      inviteVerified.value = true
      inviterName.value = payload.tenantName || '合作门店'
      return
    }
    inviteError.value = '邀请码无效，请重新输入'
  } catch {
    inviteError.value = '验证失败，请稍后再试'
  } finally {
    verifyingCode.value = false
  }
}

const doUpload = (onSuccess: (url: string) => void) => {
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success: async (result) => {
      const filePath = result.tempFilePaths?.[0]
      if (!filePath) return
      try {
        const token = uni.getStorageSync('token')
        const uploadResponse: any = await uni.uploadFile({
          url: `${getApiOrigin()}/api/upload/image`,
          filePath,
          name: 'file',
          header: token ? { Authorization: `Bearer ${token}` } : {},
        })
        const payload =
          typeof uploadResponse.data === 'string'
            ? JSON.parse(uploadResponse.data)
            : uploadResponse.data
        if (payload?.url) {
          const fullUrl = payload.url.startsWith('http')
            ? payload.url
            : `${getApiOrigin()}${payload.url}`
          onSuccess(fullUrl)
          return
        }
        uni.showToast({ title: '上传失败', icon: 'none' })
      } catch {
        uni.showToast({ title: '上传失败', icon: 'none' })
      }
    },
  })
}

const uploadLicense = () => doUpload((url) => { formData.value.businessLicense = url })
const uploadPhoto = () => doUpload((url) => { formData.value.venuePhoto = url })

const toggleMerchantAgreed = () => {
  merchantAgreed.value = !merchantAgreed.value
}

const openMerchantAgreement = () => {
  uni.navigateTo({ url: '/pages/common/agreement/index?type=MERCHANT' })
}

const handleSubmit = async () => {
  if (!formData.value.name.trim()) {
    uni.showToast({ title: '请输入场馆名称', icon: 'none' })
    return
  }
  if (!formData.value.contactName.trim()) {
    uni.showToast({ title: '请输入联系人姓名', icon: 'none' })
    return
  }
  if (!formData.value.contactPhone.trim() || formData.value.contactPhone.trim().length < 11) {
    uni.showToast({ title: '请输入正确的联系电话', icon: 'none' })
    return
  }
  if (!merchantAgreed.value) {
    uni.showToast({ title: '请先同意商家协议', icon: 'none' })
    return
  }

  submitting.value = true
  currentStep.value = 2

  try {
    const response: any = await uni.request({
      url: `${getApiOrigin()}/api/tenant/public/apply`,
      method: 'POST',
      data: {
        name: formData.value.name.trim(),
        contactName: formData.value.contactName.trim(),
        contactPhone: formData.value.contactPhone.trim(),
        address: formData.value.address.trim() || undefined,
        businessLicense: formData.value.businessLicense || undefined,
        description: formData.value.description.trim() || undefined,
        inviteCode: formData.value.inviteCode.trim() || undefined,
        categories: selectedCategories.value.length ? selectedCategories.value : undefined,
      },
    })

    const result = Array.isArray(response) ? response[1] : response
    if (result?.statusCode === 200 || result?.statusCode === 201) {
      uni.showModal({
        title: '申请已提交',
        content: '平台会尽快审核您的申请，请保持电话畅通。',
        showCancel: false,
        success: () => { goBack() },
      })
      return
    }
    uni.showToast({ title: result?.data?.message || '提交失败，请重试', icon: 'none' })
  } catch {
    uni.showToast({ title: '网络错误，请重试', icon: 'none' })
  } finally {
    submitting.value = false
  }
}
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: #fff;
}

/* ── TopBar ── */
.topbar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 50;
  background: rgba(255, 255, 255, 0.8);
  backdrop-filter: blur(40rpx);
  -webkit-backdrop-filter: blur(40rpx);
}

.topbar__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 32rpx;
  height: calc(88rpx + env(safe-area-inset-top, 0px));
  padding-top: env(safe-area-inset-top, 0px);
}

.topbar__close {
  width: 60rpx;
  display: flex;
  align-items: center;
}

.topbar__icon {
  font-family: 'Material Symbols Outlined', sans-serif;
  font-size: 44rpx;
  color: #000;
}

.topbar__title {
  font-size: 26rpx;
  font-weight: 700;
  letter-spacing: 4rpx;
  text-transform: uppercase;
  color: #000;
}

.topbar__spacer {
  width: 120rpx;
}

/* ── Scroll ── */
.page__scroll {
  height: 100vh;
}

.page__body {
  padding: calc(88rpx + env(safe-area-inset-top, 0px) + 40rpx) 32rpx
    calc(220rpx + env(safe-area-inset-bottom, 0px));
}

/* ── Steps ── */
.steps {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  position: relative;
  margin-bottom: 64rpx;
}

.steps__line {
  position: absolute;
  top: 32rpx;
  left: 0;
  right: 0;
  height: 2rpx;
  background: #e8e8e8;
  z-index: 0;
}

.steps__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  position: relative;
  z-index: 1;
  background: #fff;
  padding: 0 16rpx;
}

.steps__num {
  width: 56rpx;
  height: 56rpx;
  border-radius: 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #e8e8e8;
  margin-bottom: 12rpx;
}

.steps__num--active {
  background: #000;
}

.steps__num-text {
  font-size: 22rpx;
  font-weight: 700;
  color: #777;
}

.steps__num--active .steps__num-text {
  color: #fff;
}

.steps__label {
  font-size: 18rpx;
  font-weight: 700;
  letter-spacing: 2rpx;
  text-transform: uppercase;
  color: #777;
}

.steps__label--active {
  color: #000;
}

/* ── Section ── */
.section {
  margin-bottom: 48rpx;
}

.section__head {
  display: flex;
  align-items: baseline;
  gap: 24rpx;
  margin-bottom: 32rpx;
}

.section__title {
  font-size: 52rpx;
  font-weight: 900;
  font-style: italic;
  letter-spacing: -2rpx;
  text-transform: uppercase;
  color: #1b1b1b;
  flex-shrink: 0;
}

.section__line {
  flex: 1;
  height: 4rpx;
  background: #000;
}

/* ── Field ── */
.field {
  margin-bottom: 28rpx;
}

.field__label {
  display: block;
  font-size: 18rpx;
  font-weight: 700;
  letter-spacing: 2rpx;
  text-transform: uppercase;
  color: #474747;
  margin-bottom: 8rpx;
  padding-left: 4rpx;
}

.field__input-wrap {
  position: relative;
}

.field__input {
  width: 100%;
  height: 88rpx;
  padding: 0 24rpx;
  background: #e8e8e8;
  border: none;
  border-radius: 12rpx;
  font-size: 28rpx;
  color: #1b1b1b;
}

.field__placeholder {
  color: #999;
}

.field__underline {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 0;
  height: 4rpx;
  background: #000;
  transition: width 0.3s ease;
  border-radius: 0 0 12rpx 12rpx;
}

.field__input:focus + .field__underline,
.field__input-wrap:focus-within .field__underline {
  width: 100%;
}

.field__input-row {
  display: flex;
  gap: 12rpx;
  align-items: stretch;
}

.field__location-btn {
  width: 88rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #e8e8e8;
  border-radius: 12rpx;
}

.field__location-icon {
  font-family: 'Material Symbols Outlined', sans-serif;
  font-size: 40rpx;
  color: #000;
}

.field__error {
  display: block;
  font-size: 22rpx;
  margin-top: 12rpx;
  color: #ba1a1a;
}

.field__hint {
  display: block;
  font-size: 22rpx;
  margin-top: 12rpx;
  color: #777;
}

/* ── Categories ── */
.categories {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16rpx;
}

.cat {
  text-align: center;
  padding: 28rpx 0;
  border-radius: 12rpx;
  background: #e8e8e8;
}

.cat--active {
  background: #000;
}

.cat__text {
  font-size: 26rpx;
  font-weight: 700;
  letter-spacing: -1rpx;
  color: #1b1b1b;
}

.cat--active .cat__text {
  color: #fff;
}

/* ── Uploads ── */
.uploads {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16rpx;
}

.upload {
  aspect-ratio: 16 / 10;
  border-radius: 12rpx;
  background: #e8e8e8;
  border: 3rpx dashed #c6c6c6;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.upload__preview {
  width: 100%;
  height: 100%;
}

.upload__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
}

.upload__icon {
  font-family: 'Material Symbols Outlined', sans-serif;
  font-size: 64rpx;
  color: #999;
}

.upload__label {
  font-size: 18rpx;
  font-weight: 700;
  letter-spacing: 2rpx;
  text-transform: uppercase;
  color: #474747;
}

/* ── Invite ── */
.invite {
  display: flex;
  gap: 16rpx;
  align-items: center;
}

.invite__btn {
  height: 88rpx;
  padding: 0 32rpx;
  border-radius: 12rpx;
  background: #000;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.invite__btn--disabled {
  opacity: 0.5;
}

.invite__btn-text {
  font-size: 24rpx;
  font-weight: 700;
  color: #fff;
  letter-spacing: 2rpx;
}

.invite__ok-title {
  display: block;
  font-size: 28rpx;
  font-weight: 700;
  color: #2e7d32;
}

.invite__ok-desc {
  display: block;
  font-size: 24rpx;
  margin-top: 8rpx;
  color: #777;
}

/* ── Bottom Submit ── */
.bottom {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 50;
  padding: 24rpx 32rpx calc(24rpx + env(safe-area-inset-bottom, 0px));
  background: rgba(255, 255, 255, 0.8);
  backdrop-filter: blur(40rpx);
  -webkit-backdrop-filter: blur(40rpx);
}

.merchant-agreement {
  display: flex;
  align-items: flex-start;
  gap: 14rpx;
  margin-bottom: 18rpx;
}

.merchant-agreement__check {
  width: 32rpx;
  height: 32rpx;
  border-radius: 6rpx;
  border: 2rpx solid #777;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 2rpx;
}

.merchant-agreement__check--on {
  background: #000;
  border-color: #000;
}

.merchant-agreement__tick {
  font-size: 20rpx;
  font-weight: 700;
  color: #fff;
}

.merchant-agreement__text {
  font-size: 22rpx;
  line-height: 1.5;
  color: #474747;
}

.merchant-agreement__link {
  font-weight: 700;
  color: #000;
}

.bottom__btn {
  width: 100%;
  height: 96rpx;
  border-radius: 12rpx;
  background: #000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.bottom__btn--loading {
  opacity: 0.6;
}

.bottom__btn-text {
  font-size: 28rpx;
  font-weight: 900;
  letter-spacing: 6rpx;
  text-transform: uppercase;
  color: #fff;
}
</style>
