<template>
  <view class="page">
    <!-- Top Nav -->
    <view class="topbar">
      <view class="topbar__inner">
        <view class="topbar__close" @tap="goBack">
          <text class="topbar__icon">&#xe5cd;</text>
        </view>
        <text class="topbar__title">MONOLITH</text>
        <view class="topbar__capsule"></view>
      </view>
    </view>

    <scroll-view scroll-y class="page__scroll">
      <view class="page__body">
        <!-- Brand -->
        <view class="brand">
          <text class="brand__name">TOPLEAD</text>
          <view class="brand__bar"></view>
          <text class="brand__slogan">KINETIC PRECISION</text>
        </view>

        <!-- Hero Image Placeholder -->
        <view class="hero">
          <image
            v-if="loginLogoImage"
            :src="loginLogoImage"
            class="hero__logo"
            mode="aspectFit"
            @error="handleLoginLogoError"
          />
          <view v-else class="hero__fallback">
            <text class="hero__fallback-text">{{ storeInitial }}</text>
          </view>
          <view class="hero__overlay">
            <text class="hero__text">{{ themeConfig.storeNameDisplay || 'TOPLEAD' }}</text>
          </view>
        </view>

        <!-- Login Buttons -->
        <view class="actions">
          <!-- WeChat Login -->
          <button
            class="btn btn--primary"
            open-type="getPhoneNumber"
            @getphonenumber="handleWechatLogin"
          >
            <text class="btn__wechat-icon">&#xe900;</text>
            <text class="btn__text btn__text--primary">微信一键快捷登录</text>
          </button>

          <!-- Phone Login -->
          <view class="btn btn--secondary" @tap="showPhoneLogin">
            <text class="btn__text">手机号密码登录</text>
          </view>

          <view class="actions__divider"></view>
        </view>

        <!-- Phone Login Form (toggled) -->
        <view v-if="phoneLoginVisible" class="phone-form">
          <view class="phone-form__field">
            <text class="phone-form__label">手机号</text>
            <input
              v-model="phone"
              type="number"
              maxlength="11"
              placeholder="请输入手机号"
              placeholder-class="phone-form__placeholder"
              class="phone-form__input"
            />
          </view>
          <view class="phone-form__field">
            <text class="phone-form__label">密码</text>
            <input
              v-model="password"
              type="password"
              placeholder="请输入登录密码"
              placeholder-class="phone-form__placeholder"
              class="phone-form__input"
            />
          </view>
          <view class="btn btn--primary btn--submit" @tap="handleLogin">
            <text class="btn__text btn__text--primary">{{ loading ? '登录中...' : '登录' }}</text>
          </view>
        </view>

        <!-- #ifdef H5 || MP-WEIXIN -->
        <view v-if="isDevQuickLoginVisible" class="quick-login">
          <view class="quick-login__divider">
            <view class="quick-login__line"></view>
            <text class="quick-login__label">DEV 快捷登录</text>
            <view class="quick-login__line"></view>
          </view>
          <view class="quick-login__btns">
            <view class="quick-login__btn" @tap="quickLogin('user')">
              <text class="quick-login__btn-text">用户登录</text>
            </view>
            <view class="quick-login__btn" @tap="quickLogin('coach')">
              <text class="quick-login__btn-text">教练登录</text>
            </view>
          </view>
        </view>
        <!-- #endif -->

        <!-- Agreement -->
        <view class="agreement">
          <view class="agreement__row" @tap="toggleAgreed">
            <view class="agreement__check" :class="{ 'agreement__check--on': agreed }">
              <text v-if="agreed" class="agreement__tick">✓</text>
            </view>
            <text class="agreement__text">
              我已阅读并同意
              <text class="agreement__link" @tap.stop="showAgreement('user')">《用户协议》</text>
              和
              <text class="agreement__link" @tap.stop="showAgreement('privacy')">《隐私政策》</text>
            </text>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { onLoad } from '@dcloudio/uni-app'
import { getApiOrigin } from '@/services/api'
import { useThemeStore } from '@/store/theme'
import { useUserStore } from '@/store/user'
import { wechatPhoneLogin } from '@/services/auth.service'
import { resolveImageUrl } from '@/utils/image'
import { validatePhone } from '@/utils/validators'

const themeStore = useThemeStore()
const userStore = useUserStore()
const { themeConfig } = storeToRefs(themeStore)

const phone = ref('')
const password = ref('')
const agreed = ref(false)
const loading = ref(false)
const phoneLoginVisible = ref(false)
const logoImageBroken = ref(false)
const isDevQuickLoginVisible = import.meta.env.DEV || import.meta.env.VITE_DEV_QUICK_LOGIN === 'true'

const normalizeAssetUrl = (value?: string | null, fallback = '') => {
  return resolveImageUrl(value, getApiOrigin(), fallback)
}

const loginLogoImage = computed(() => {
  if (logoImageBroken.value) return ''
  return normalizeAssetUrl(themeConfig.value.logoUrl, '')
})

const storeInitial = computed(() => {
  const name = String(themeConfig.value.storeNameDisplay || themeConfig.value.storeName || 'TOPLEAD').trim()
  return name.slice(0, 1).toUpperCase()
})

const handleLoginLogoError = () => {
  logoImageBroken.value = true
}

const showPhoneLogin = () => {
  phoneLoginVisible.value = !phoneLoginVisible.value
}

const toggleAgreed = () => {
  agreed.value = !agreed.value
}

const requestJson = async (url: string, method: 'GET' | 'POST', data?: any, extraHeader?: Record<string, string>) => {
  const result: any = await uni.request({
    url,
    method,
    data,
    header: {
      'Content-Type': 'application/json',
      'X-Tenant-Id': String(uni.getStorageSync('tenantId') || ''),
      ...(extraHeader || {}),
    },
  })
  const response = Array.isArray(result) ? result[1] : result
  const body = response?.data
  if (!response?.statusCode || response.statusCode < 200 || response.statusCode >= 300 || !body) {
    throw new Error(body?.message || '请求失败')
  }
  if (body.code && body.code !== 200) {
    throw new Error(body.message || '请求失败')
  }
  return body.data || body
}

const loadPublicTheme = async (tenantId: number) => {
  if (!tenantId) return
  try {
    const data = await requestJson(
      `${getApiOrigin()}/api/theme/public?tenantId=${tenantId}&_t=${Date.now()}`,
      'GET',
    )
    themeStore.setTheme({
      tenantId: Number(data?.tenantId || tenantId),
      primaryColor: String(data?.primaryColor || '#d7c690'),
      secondaryColor: String(data?.secondaryColor || '#9f905e'),
      logoUrl: normalizeAssetUrl(data?.logoUrl),
      bannerUrl: normalizeAssetUrl(data?.bannerUrl),
      storeNameDisplay: String(data?.storeNameDisplay || data?.storeName || 'TOPLEAD'),
      storeName: String(data?.storeName || data?.storeNameDisplay || 'TOPLEAD'),
      coachLabel: String(data?.coachLabel || '教练'),
      backgroundColor: String(data?.backgroundColor || ''),
      listImage: normalizeAssetUrl(data?.listImage),
      isDark: data?.isDark !== false,
      mallEnabled: data?.mallEnabled === true,
      scheduleExportEnabled: data?.scheduleExportEnabled === true,
      trainingPlanEnabled: data?.trainingPlanEnabled === true,
      activityEnabled: data?.activityEnabled === true,
      courseGroupEnabled: data?.courseGroupEnabled !== false,
      auditStatus: data?.auditStatus || 'APPROVED',
    } as any)
    logoImageBroken.value = false
  } catch (error) {
    console.error('loadPublicTheme failed', error)
  }
}

const ensureAgreement = () => {
  if (agreed.value) return true
  uni.showToast({ title: '请先同意用户协议与隐私政策', icon: 'none' })
  return false
}

const loginAndNavigate = async (result: any) => {
  userStore.login(result.accessToken, result.refreshToken, result.user)
  await loadPublicTheme(Number(result?.user?.tenantId || uni.getStorageSync('tenantId') || 0))
  uni.showToast({ title: '登录成功', icon: 'success' })
  setTimeout(() => {
    const redirectUrl = String(uni.getStorageSync('loginRedirectUrl') || '')
    if (redirectUrl && result?.user?.role !== 'COACH') {
      uni.removeStorageSync('loginRedirectUrl')
      uni.redirectTo({
        url: redirectUrl,
        fail: () => uni.reLaunch({ url: redirectUrl }),
      })
      return
    }
    if (result?.user?.role === 'COACH') {
      uni.reLaunch({ url: '/pages/coach/workbench/index' })
      return
    }
    uni.switchTab({ url: '/pages/user/home/index' })
  }, 300)
}

const handleLogin = async () => {
  if (!validatePhone(phone.value)) {
    uni.showToast({ title: '请输入正确的手机号', icon: 'none' })
    return
  }
  if (!password.value || password.value.length < 6) {
    uni.showToast({ title: '密码长度不能少于 6 位', icon: 'none' })
    return
  }
  if (!ensureAgreement()) return

  loading.value = true
  try {
    const result: any = await requestJson(`${getApiOrigin()}/api/auth/login`, 'POST', {
      phone: phone.value,
      password: password.value,
    })
    await loginAndNavigate(result)
  } catch (error: any) {
    console.error('handleLogin failed', error)
    uni.showToast({ title: error?.message || '登录失败，请重试', icon: 'none' })
  } finally {
    loading.value = false
  }
}

const handleWechatLogin = async (e: any) => {
  if (!ensureAgreement()) return
  if (e?.detail?.errMsg !== 'getPhoneNumber:ok' || !e?.detail?.code) {
    uni.showToast({ title: '授权失败', icon: 'none' })
    return
  }

  const tenantId = Number(uni.getStorageSync('tenantId') || 0)
  if (!tenantId) {
    uni.showToast({ title: '请先选择门店', icon: 'none' })
    return
  }

  loading.value = true
  try {
    const loginResult: any = await uni.login({ provider: 'weixin' })
    const loginCode = Array.isArray(loginResult) ? loginResult[1]?.code : loginResult?.code
    if (!loginCode) {
      throw new Error('微信登录凭证获取失败')
    }

    const result = await wechatPhoneLogin({
      loginCode,
      phoneCode: e.detail.code,
      tenantId,
    })
    await loginAndNavigate(result)
  } catch (error: any) {
    uni.showToast({ title: error?.message || '微信登录失败，请重试', icon: 'none' })
  } finally {
    loading.value = false
  }
}

/** DEV 快捷登录 */
const quickLogin = async (role: 'user' | 'coach') => {
  const accounts: Record<string, { phone: string; password: string }> = {
    user: { phone: '13900000001', password: '888888' },
    coach: { phone: '13800000011', password: '888888' },
  }
  const account = accounts[role]

  loading.value = true
  try {
    const result: any = await requestJson(`${getApiOrigin()}/api/auth/login`, 'POST', {
      phone: account.phone,
      password: account.password,
    })
    await loginAndNavigate(result)
  } catch (error: any) {
    uni.showToast({ title: error?.message || `${role}快捷登录失败`, icon: 'none' })
  } finally {
    loading.value = false
  }
}

const showAgreement = (type: 'user' | 'privacy') => {
  const agreementType = type === 'privacy' ? 'PRIVACY' : 'USER'
  uni.navigateTo({ url: `/pages/common/agreement/index?type=${agreementType}` })
}

const goBack = () => {
  uni.navigateBack({
    fail: () => {
      uni.reLaunch({ url: '/pages/tenant-select/index' })
    },
  })
}

onLoad((options) => {
  const routeTenantId = Number(options?.tenant_id || options?.tenantId || 0)
  if (routeTenantId) {
    uni.setStorageSync('tenantId', String(routeTenantId))
  }

  const tenantId = routeTenantId || Number(uni.getStorageSync('tenantId') || 0)
  if (tenantId) {
    loadPublicTheme(tenantId)
  }
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: #f9f9f9;
}

/* ── TopBar ── */
.topbar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 50;
  background: #f9f9f9;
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
  font-size: 30rpx;
  font-weight: 900;
  letter-spacing: -1rpx;
  text-transform: uppercase;
  color: #000;
}

.topbar__capsule {
  width: 174rpx;
  height: 64rpx;
  border-radius: 32rpx;
  background: rgba(0, 0, 0, 0.05);
  border: 1rpx solid rgba(0, 0, 0, 0.06);
}

/* ── Scroll ── */
.page__scroll {
  height: 100vh;
}

.page__body {
  padding: calc(88rpx + env(safe-area-inset-top, 0px) + 24rpx) 44rpx 80rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: 100vh;
}

/* ── Brand ── */
.brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 64rpx 0 40rpx;
}

.brand__name {
  font-size: 96rpx;
  font-weight: 900;
  letter-spacing: -4rpx;
  color: #000;
  line-height: 1;
}

.brand__bar {
  width: 48rpx;
  height: 6rpx;
  background: #000;
  margin: 16rpx 0 24rpx;
}

.brand__slogan {
  font-size: 22rpx;
  font-weight: 500;
  letter-spacing: 8rpx;
  text-transform: uppercase;
  color: #474747;
}

/* ── Hero ── */
.hero {
  position: relative;
  width: 100%;
  height: 520rpx;
  border-radius: 12rpx;
  background:
    radial-gradient(circle at 24% 20%, rgba(255, 255, 255, 0.18), transparent 34%),
    linear-gradient(135deg, #222, #050505);
  margin-bottom: 64rpx;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.hero__logo {
  width: 260rpx;
  height: 260rpx;
  position: relative;
  z-index: 1;
  border-radius: 32rpx;
}

.hero__fallback {
  position: relative;
  z-index: 1;
  width: 180rpx;
  height: 180rpx;
  border-radius: 40rpx;
  background: rgba(255, 255, 255, 0.12);
  border: 2rpx solid rgba(255, 255, 255, 0.24);
  display: flex;
  align-items: center;
  justify-content: center;
}

.hero__fallback-text {
  font-size: 88rpx;
  font-weight: 900;
  color: #fff;
  line-height: 1;
}

.hero__overlay {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1;
  width: 100%;
  padding: 32rpx;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.6), transparent);
}

.hero__text {
  font-size: 28rpx;
  font-weight: 700;
  color: #fff;
  letter-spacing: 2rpx;
}

/* ── Buttons ── */
.actions {
  width: 100%;
  max-width: 600rpx;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.btn {
  width: 100%;
  height: 100rpx;
  border-radius: 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16rpx;
}

.btn--primary {
  background: #000;
  padding: 0;
  margin: 0;
  border: none;
  line-height: 100rpx;

  &::after {
    border: none;
  }
}

.btn--secondary {
  background: #f9f9f9;
  border: 2rpx solid rgba(0, 0, 0, 0.1);
}

.btn__text {
  font-size: 28rpx;
  font-weight: 700;
  letter-spacing: 2rpx;
  color: #000;
}

.btn__text--primary {
  color: #fff;
}

.btn__wechat-icon {
  font-size: 40rpx;
  color: #fff;
}

.actions__divider {
  height: 2rpx;
  margin-top: 8rpx;
  background: linear-gradient(to right, transparent, rgba(0, 0, 0, 0.06), transparent);
}

/* ── Phone Form ── */
.phone-form {
  width: 100%;
  max-width: 600rpx;
  margin-top: 32rpx;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.phone-form__field {
  background: #e8e8e8;
  border-radius: 12rpx;
  padding: 20rpx 24rpx;
}

.phone-form__label {
  display: block;
  font-size: 18rpx;
  font-weight: 700;
  letter-spacing: 2rpx;
  text-transform: uppercase;
  color: #474747;
  margin-bottom: 8rpx;
}

.phone-form__input {
  height: 56rpx;
  font-size: 28rpx;
  color: #1b1b1b;
}

.phone-form__placeholder {
  color: #999;
}

.btn--submit {
  margin-top: 8rpx;
}

/* ── Quick Login ── */
.quick-login {
  width: 100%;
  max-width: 600rpx;
  margin-top: 40rpx;
}

.quick-login__divider {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 20rpx;
}

.quick-login__line {
  flex: 1;
  height: 2rpx;
  background: #e2e2e2;
}

.quick-login__label {
  font-size: 18rpx;
  font-weight: 700;
  letter-spacing: 4rpx;
  text-transform: uppercase;
  color: #777;
  white-space: nowrap;
}

.quick-login__btns {
  display: flex;
  gap: 16rpx;
}

.quick-login__btn {
  flex: 1;
  height: 80rpx;
  border-radius: 12rpx;
  background: #e8e8e8;
  display: flex;
  align-items: center;
  justify-content: center;
}

.quick-login__btn-text {
  font-size: 24rpx;
  font-weight: 700;
  color: #1b1b1b;
  letter-spacing: 2rpx;
}

/* ── Agreement ── */
.agreement {
  width: 100%;
  max-width: 600rpx;
  margin-top: 48rpx;
  padding-bottom: 40rpx;
}

.agreement__row {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
}

.agreement__check {
  width: 32rpx;
  height: 32rpx;
  border: 2rpx solid #777;
  border-radius: 6rpx;
  flex-shrink: 0;
  margin-top: 4rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.agreement__check--on {
  background: #000;
  border-color: #000;
}

.agreement__tick {
  font-size: 20rpx;
  color: #fff;
  font-weight: 700;
}

.agreement__text {
  font-size: 22rpx;
  line-height: 1.6;
  color: #474747;
  font-weight: 500;
}

.agreement__link {
  color: #000;
  font-weight: 700;
}
</style>
