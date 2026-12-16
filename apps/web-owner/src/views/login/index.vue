<template>
  <div class="login-page">
    <div class="login-container">
      <div class="login-header">
        <div class="logo">
          <div class="logo-icon">T</div>
          <span class="logo-text">TOPLEAD</span>
        </div>
        <p class="logo-slogan">跃顶 · 商家管理后台</p>
      </div>

      <div class="login-card">
        <h2 class="login-title">欢迎登录</h2>

        <el-form ref="formRef" :model="form" :rules="rules" size="large">
          <el-form-item prop="phone">
            <el-input
              v-model="form.phone"
              placeholder="请输入账号手机号"
              prefix-icon="Iphone"
              maxlength="11"
            />
          </el-form-item>

          <el-form-item prop="password">
            <el-input
              v-model="form.password"
              type="password"
              placeholder="请输入密码"
              prefix-icon="Lock"
              show-password
              @keyup.enter="handleLogin"
            />
          </el-form-item>

          <el-form-item>
            <el-button
              type="primary"
              class="login-btn"
              :loading="loading"
              @click="handleLogin"
            >
              登录
            </el-button>
          </el-form-item>
        </el-form>
      </div>

      <div class="login-footer">
        <p>© 2024 跃顶 TOPLEAD. All rights reserved.</p>
        <p>
          <a
            class="icp-link"
            href="https://beian.miit.gov.cn/"
            target="_blank"
            rel="noopener noreferrer"
          >
            琼ICP备2026008735号
          </a>
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { useUserStore } from '@/store'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()

const formRef = ref<FormInstance>()
const loading = ref(false)
const form = reactive({
  phone: '',
  password: '',
})

const rules: FormRules = {
  phone: [
    { required: true, message: '请输入手机号或账号', trigger: 'blur' },
    { pattern: /^(1[3-9]\d{9}|[A-Za-z0-9_.-]{2,32})$/, message: '手机号或账号格式不正确', trigger: 'blur' },
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, message: '密码至少6位', trigger: 'blur' },
  ],
}

const handleLogin = async () => {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  loading.value = true
  try {
    await userStore.login(form.phone, form.password)
    ElMessage.success('登录成功')
    const redirect = (route.query.redirect as string) || '/dashboard'
    router.push(redirect)
  } finally {
    loading.value = false
  }
}
</script>

<style lang="scss" scoped>
@use '@/styles/variables.scss' as *;

.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, $color-primary 0%, $color-primary-dark 100%);
  padding: $spacing-lg;
}

.login-container {
  width: 100%;
  max-width: 420px;
}

.login-header {
  text-align: center;
  margin-bottom: $spacing-xl;

  .logo {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: $spacing-sm;
    margin-bottom: $spacing-md;

    .logo-icon {
      width: 48px;
      height: 48px;
      background-color: #fff;
      color: $color-primary;
      border-radius: $radius-lg;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 28px;
      font-weight: 700;
    }

    .logo-text {
      font-size: 28px;
      font-weight: 600;
      color: #fff;
      letter-spacing: 0.15em;
    }
  }

  .logo-slogan {
    color: rgba(255, 255, 255, 0.8);
    font-size: 14px;
  }
}

.login-card {
  background-color: #fff;
  border-radius: $radius-lg;
  padding: $spacing-xl;
  box-shadow: $shadow-lg;
}

.login-title {
  font-size: 24px;
  font-weight: 600;
  color: $color-text-primary;
  text-align: center;
  margin-bottom: $spacing-xl;
}

.login-btn {
  width: 100%;
  height: 48px;
  font-size: 16px;
}

.login-footer {
  text-align: center;
  margin-top: $spacing-xl;
  color: rgba(255, 255, 255, 0.75);
  font-size: 12px;

  p {
    margin: 4px 0;
  }

  .icp-link {
    color: rgba(255, 255, 255, 0.9);
    text-decoration: none;
  }

  .icp-link:hover {
    text-decoration: underline;
  }
}
</style>
