<template>
  <div class="theme-page">
    <!-- 审核状态横幅 -->
    <div v-if="reviewStatus !== 'NONE'" :class="['review-banner', `review-${reviewStatus.toLowerCase()}`]">
      <el-icon><Warning /></el-icon>
      <span v-if="reviewStatus === 'PENDING'">当前配置正在审核中，审核通过后将自动生效</span>
      <span v-else-if="reviewStatus === 'APPROVED'">配置已审核通过，正在生效中</span>
      <span v-else-if="reviewStatus === 'REJECTED'">
        审核未通过：{{ reviewReason }}
        <el-button type="primary" link @click="handleResubmit">重新提交</el-button>
      </span>
    </div>

    <div class="theme-content">
      <!-- 左侧：配置表单 -->
      <div class="config-panel">
        <el-card shadow="never">
          <template #header>
            <div class="card-header">
              <span>店铺装修配置</span>
              <el-tag v-if="hasUnsavedChanges" type="warning" size="small">未保存</el-tag>
            </div>
          </template>

          <el-form :model="themeConfig" label-position="top" class="config-form">
            <!-- 预设模板选择 -->
            <el-form-item label="选择预设主题风格">
              <div class="template-grid">
                <div
                  v-for="template in templates"
                  :key="template.id"
                  :class="['template-card', { active: selectedTemplate === template.id }]"
                  @click="selectTemplate(template)"
                >
                  <div class="template-preview" :style="{ background: template.backgroundColor }">
                    <div class="template-header" :style="{ background: template.primaryColor }"></div>
                    <div class="template-accent" :style="{ background: template.accentColor }"></div>
                    <div class="template-content">
                      <div class="template-card-inner" :style="{ borderColor: template.primaryColor }"></div>
                    </div>
                    <div v-if="template.isDark" class="template-dark-badge">暗</div>
                  </div>
                  <span class="template-name">{{ template.name }}</span>
                  <span class="template-desc">{{ template.description }}</span>
                </div>
              </div>
            </el-form-item>

            <!-- 店铺名称 -->
            <el-form-item label="店铺名称">
              <el-input v-model="themeConfig.shopName" placeholder="请输入店铺名称" maxlength="20" show-word-limit />
            </el-form-item>

            <el-form-item label="教练称呼">
              <el-input
                v-model="themeConfig.coachLabel"
                placeholder="例如：教练、老师、疗养师"
                maxlength="20"
                show-word-limit
              />
              <div class="upload-tip">小程序端所有“教练”展示文案会按这里的称呼替换。</div>
            </el-form-item>

            <!-- 品牌色彩 -->
            <el-form-item label="主题色">
              <div class="color-picker-row">
                <el-color-picker v-model="themeConfig.primaryColor" />
                <span class="color-value">{{ themeConfig.primaryColor }}</span>
                <el-input v-model="themeConfig.primaryColor" class="color-input" />
              </div>
            </el-form-item>

            <el-form-item label="强调色">
              <div class="color-picker-row">
                <el-color-picker v-model="themeConfig.accentColor" />
                <span class="color-value">{{ themeConfig.accentColor }}</span>
                <el-input v-model="themeConfig.accentColor" class="color-input" />
              </div>
            </el-form-item>

            <el-form-item label="背景色">
              <div class="color-picker-row">
                <el-color-picker v-model="themeConfig.backgroundColor" />
                <span class="color-value">{{ themeConfig.backgroundColor }}</span>
                <el-input v-model="themeConfig.backgroundColor" class="color-input" />
              </div>
            </el-form-item>

            <!-- Logo 上传 -->
            <el-form-item label="店铺 Logo">
              <el-upload
                class="logo-uploader"
                action="#"
                :auto-upload="false"
                :show-file-list="false"
                :on-change="handleLogoChange"
                accept="image/*"
              >
                <div v-if="themeConfig.logoUrl || logoPreviewUrl" class="logo-preview">
                  <img :src="logoPreviewUrl" alt="Logo" />
                  <div class="logo-overlay">
                    <el-icon><Plus /></el-icon>
                    <span>更换</span>
                  </div>
                </div>
                <div v-else class="logo-placeholder">
                  <el-icon><Plus /></el-icon>
                  <span>上传 Logo</span>
                </div>
              </el-upload>
              <div class="upload-tip">建议尺寸：200×200px，支持 PNG/JPG 格式</div>
            </el-form-item>

            <!-- Banner 上传 -->
            <el-form-item label="首页 Banner">
              <el-upload
                class="banner-uploader"
                action="#"
                :auto-upload="false"
                :file-list="bannerList"
                :on-change="handleBannerChange"
                :on-remove="handleBannerRemove"
                list-type="picture-card"
                accept="image/*"
                :limit="5"
              >
                <el-icon><Plus /></el-icon>
              </el-upload>
              <div class="upload-tip">建议尺寸：750×400px，最多上传 5 张</div>
            </el-form-item>

            <!-- 店铺选择页展示图上传 -->
            <el-form-item label="店铺列表展示图">
              <el-upload
                class="list-image-uploader"
                action="#"
                :auto-upload="false"
                :show-file-list="false"
                :on-change="handleListImageChange"
                accept="image/*"
              >
                <div v-if="themeConfig.listImageUrl || listImagePreviewUrl" class="list-image-preview">
                  <img :src="listImagePreviewUrl" alt="展示图" />
                  <div class="list-image-overlay">
                    <el-icon><Plus /></el-icon>
                    <span>更换</span>
                  </div>
                </div>
                <div v-else class="list-image-placeholder">
                  <el-icon><Plus /></el-icon>
                  <span>上传展示图</span>
                </div>
              </el-upload>
              <div class="upload-tip">用于小程序店铺选择页展示，建议尺寸：750×400px</div>
            </el-form-item>

            <!-- 店铺介绍 -->
            <el-form-item label="店铺介绍">
              <el-input
                v-model="themeConfig.description"
                type="textarea"
                :rows="3"
                placeholder="请输入店铺介绍（选填）"
                maxlength="200"
                show-word-limit
              />
            </el-form-item>
          </el-form>
        </el-card>
      </div>

      <!-- 右侧：实时预览 -->
      <div class="preview-panel">
        <el-card shadow="never">
          <template #header>
            <div class="card-header">
              <span>实时预览</span>
              <el-radio-group v-model="previewPage" size="small">
                <el-radio-button value="home">首页</el-radio-button>
                <el-radio-button value="course">课程页</el-radio-button>
                <el-radio-button value="profile">个人中心</el-radio-button>
              </el-radio-group>
            </div>
          </template>

          <!-- 手机模拟器 -->
          <div class="phone-simulator">
            <div class="phone-frame">
              <div class="phone-notch"></div>
              <div class="phone-screen" :style="previewStyles">
                <!-- 首页预览 -->
                <template v-if="previewPage === 'home'">
                  <div class="preview-header" :style="{ background: themeConfig.primaryColor }">
                    <div class="preview-logo">
                      <img v-if="themeConfig.logoUrl || logoPreviewUrl" :src="logoPreviewUrl" alt="Logo" />
                      <div v-else class="logo-placeholder-small"></div>
                    </div>
                    <span class="preview-shop-name">{{ themeConfig.shopName || '店铺名称' }}</span>
                  </div>
                  <div class="preview-banner">
                    <div v-if="bannerList.length > 0" class="banner-slide">
                      <img :src="getBannerPreviewUrl(bannerList[0])" alt="Banner" />
                    </div>
                    <div v-else class="banner-placeholder">Banner 区域</div>
                  </div>
                  <div class="preview-section">
                    <div class="section-title">热门课程</div>
                    <div class="course-cards">
                      <div class="course-card" v-for="i in 2" :key="i">
                        <div class="course-img"></div>
                        <div class="course-info">
                          <div class="course-name">瑜伽课程 {{ i }}</div>
                          <div class="course-price" :style="{ color: themeConfig.accentColor }">¥199</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </template>

                <!-- 课程页预览 -->
                <template v-else-if="previewPage === 'course'">
                  <div class="preview-header" :style="{ background: themeConfig.primaryColor }">
                    <span>课程列表</span>
                  </div>
                  <div class="preview-tabs">
                    <div class="tab active" :style="{ color: themeConfig.primaryColor, borderColor: themeConfig.primaryColor }">全部</div>
                    <div class="tab">团课</div>
                    <div class="tab">私教</div>
                  </div>
                  <div class="preview-course-list">
                    <div class="course-item" v-for="i in 3" :key="i">
                      <div class="course-thumb"></div>
                      <div class="course-detail">
                        <div class="course-title">瑜伽基础课 {{ i }}</div>
                        <div class="course-meta">周一 10:00 | 王{{ themeConfig.coachLabel || '教练' }}</div>
                        <div class="course-bottom">
                          <span class="price" :style="{ color: themeConfig.accentColor }">¥99/节</span>
                          <span class="btn" :style="{ background: themeConfig.primaryColor }">预约</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </template>

                <!-- 个人中心预览 -->
                <template v-else>
                  <div class="preview-header profile-header" :style="{ background: themeConfig.primaryColor }">
                    <div class="profile-avatar"></div>
                    <div class="profile-info">
                      <div class="profile-name">用户昵称</div>
                      <div class="profile-vip" :style="{ background: themeConfig.accentColor }">VIP会员</div>
                    </div>
                  </div>
                  <div class="preview-stats">
                    <div class="stat-item">
                      <div class="stat-value" :style="{ color: themeConfig.primaryColor }">12</div>
                      <div class="stat-label">剩余课时</div>
                    </div>
                    <div class="stat-item">
                      <div class="stat-value" :style="{ color: themeConfig.primaryColor }">5</div>
                      <div class="stat-label">本月已上</div>
                    </div>
                    <div class="stat-item">
                      <div class="stat-value" :style="{ color: themeConfig.primaryColor }">30</div>
                      <div class="stat-label">有效天数</div>
                    </div>
                  </div>
                  <div class="preview-menu">
                    <div class="menu-item" v-for="item in ['我的预约', `我的${themeConfig.coachLabel || '教练'}`, '会员卡', '设置']" :key="item">
                      <span>{{ item }}</span>
                      <span class="arrow">›</span>
                    </div>
                  </div>
                </template>

                <!-- 底部 TabBar -->
                <div class="preview-tabbar">
                  <div :class="['tabbar-item', { active: previewPage === 'home' }]">
                    <div class="tabbar-icon"></div>
                    <span :style="previewPage === 'home' ? { color: themeConfig.primaryColor } : {}">首页</span>
                  </div>
                  <div :class="['tabbar-item', { active: previewPage === 'course' }]">
                    <div class="tabbar-icon"></div>
                    <span :style="previewPage === 'course' ? { color: themeConfig.primaryColor } : {}">课程</span>
                  </div>
                  <div :class="['tabbar-item', { active: previewPage === 'profile' }]">
                    <div class="tabbar-icon"></div>
                    <span :style="previewPage === 'profile' ? { color: themeConfig.primaryColor } : {}">我的</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </el-card>
      </div>
    </div>

    <!-- 底部操作栏 -->
    <div class="action-bar">
      <el-button @click="handleReset">
        <el-icon><RefreshLeft /></el-icon>
        重置
      </el-button>
      <el-button type="info" @click="handlePreviewQrcode">
        <el-icon><View /></el-icon>
        生成预览码
      </el-button>
      <el-button type="primary" :loading="saving" @click="handleSave">
        <el-icon><Check /></el-icon>
        保存并提交审核
      </el-button>
    </div>

    <!-- 预览二维码弹窗 -->
    <el-dialog v-model="qrcodeVisible" title="扫码预览" width="400px" center>
      <div class="qrcode-content">
        <div class="qrcode-placeholder">
          <img v-if="qrcodeUrl" :src="qrcodeUrl" alt="预览二维码" />
          <div v-else class="qrcode-loading">
            <el-icon class="is-loading"><Loading /></el-icon>
            <span>生成中...</span>
          </div>
        </div>
        <p class="qrcode-tip">使用微信扫一扫预览效果</p>
        <p class="qrcode-expire">二维码有效期：30 分钟</p>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { ElMessage, ElMessageBox, type UploadFile } from 'element-plus'
import { Warning, Plus, RefreshLeft, View, Check, Loading } from '@element-plus/icons-vue'
import { themeApi, settingsApi } from '@/api'
import { resolvePublicAssetUrl, resolveSignedUploadUrl } from '@/utils/signed-upload-url'

// 组件是否已卸载标记
let isUnmounted = false

// 安全的颜色转换函数 - 将rgba转换为hex
const rgbaToHex = (color: string): string => {
  if (!color) return '#d7c690'
  // 如果已经是hex格式，直接返回
  if (color.startsWith('#')) return color
  // 处理rgba格式
  const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*[\d.]+)?\)/)
  if (match) {
    const r = parseInt(match[1]).toString(16).padStart(2, '0')
    const g = parseInt(match[2]).toString(16).padStart(2, '0')
    const b = parseInt(match[3]).toString(16).padStart(2, '0')
    return `#${r}${g}${b}`
  }
  return color
}

// 预设模板（参考跃顶TOPLEAD设计规范）
const templates = ref([
  { 
    id: 'obsidian', 
    name: '曜石黑 Obsidian', 
    primaryColor: '#d7c690', 
    accentColor: '#9f905e',
    backgroundColor: '#131313',
    isDark: true,
    description: '深邃内敛的暗色主题，金色点缀，适合高端健身房'
  },
  { 
    id: 'aura', 
    name: '晨曦白 Aura', 
    primaryColor: '#8B6B4E', 
    accentColor: '#D8A66F',
    backgroundColor: '#FBF7F1',
    isDark: false,
    description: '温暖明亮的浅色主题，优雅大气，适合瑜伽普拉提'
  },
  { 
    id: 'kinetic', 
    name: '极光蓝 Kinetic', 
    primaryColor: '#00E5CC', 
    accentColor: '#4A90A4',
    backgroundColor: '#0F1419',
    isDark: true,
    description: '科技感暗色主题，青色高光，适合智能健身馆'
  },
  { 
    id: 'golden', 
    name: '落日暖金 Golden', 
    primaryColor: '#C4A35A', 
    accentColor: '#9A8B5A',
    backgroundColor: '#F8F6F2',
    isDark: false,
    description: '温暖的金色调，经典优雅，适合综合健身俱乐部'
  },
  { 
    id: 'crimson', 
    name: '赤诚红 Crimson', 
    primaryColor: '#FF4444', 
    accentColor: '#C93030',
    backgroundColor: '#0D0D0D',
    isDark: true,
    description: '热情激烈的红色主题，适合格斗搏击馆'
  },
])

const selectedTemplate = ref('obsidian')

// 主题配置
const themeConfig = reactive({
  shopName: '跃顶TOPLEAD',
  coachLabel: '教练',
  primaryColor: '#d7c690',
  accentColor: '#9f905e',
  backgroundColor: '#131313',
  isDark: true,
  logoUrl: '',
  banners: [] as string[],
  listImageUrl: '',
  description: '',
})

const logoPreviewUrl = ref('')
const listImagePreviewUrl = ref('')

// 原始配置（用于比较是否有修改）
const originalConfig = ref<typeof themeConfig | null>(null)

// Banner 文件列表
const bannerList = ref<UploadFile[]>([])

// 预览页面
const previewPage = ref<'home' | 'course' | 'profile'>('home')

// 审核状态
const reviewStatus = ref<'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED'>('NONE')
const reviewReason = ref('')

// 保存状态
const saving = ref(false)

// 二维码弹窗
const qrcodeVisible = ref(false)
const qrcodeUrl = ref('')

// 计算是否有未保存的修改
const hasUnsavedChanges = computed(() => {
  if (!originalConfig.value) return false
  return (
    JSON.stringify(themeConfig) !== JSON.stringify(originalConfig.value) ||
    Boolean(logoFile.value) ||
    Boolean(listImageFile.value) ||
    bannerList.value.some((banner) => Boolean(banner.raw))
  )
})

// 预览样式
const previewStyles = computed(() => ({
  '--preview-primary': themeConfig.primaryColor,
  '--preview-accent': themeConfig.accentColor,
  '--preview-bg': themeConfig.backgroundColor,
}))

const resolveSignedPreview = async (value?: string | null, fallback = '') => {
  try {
    return await resolveSignedUploadUrl(value, fallback)
  } catch {
    return resolvePublicAssetUrl(value, fallback)
  }
}

const syncImagePreviewUrls = async () => {
  logoPreviewUrl.value = await resolveSignedPreview(themeConfig.logoUrl)
  listImagePreviewUrl.value = await resolveSignedPreview(themeConfig.listImageUrl)
  bannerList.value = await Promise.all(
    bannerList.value.map(async (banner) => ({
      ...banner,
      response: {
        ...(typeof banner.response === 'object' && banner.response ? banner.response : {}),
        previewUrl: banner.url ? await resolveSignedPreview(banner.url) : '',
      },
    }))
  )
}

const getPersistedAssetUrl = (url?: string): string => {
  if (!url || url.startsWith('blob:') || url.startsWith('data:') || url.startsWith('/api/upload/private/')) return ''
  return url
}

// 选择模板 - 直接更新配置
const selectTemplate = (template: typeof templates.value[0]) => {
  console.log('选择模板:', template.name)
  selectedTemplate.value = template.id
  themeConfig.primaryColor = template.primaryColor
  themeConfig.accentColor = template.accentColor
  themeConfig.backgroundColor = template.backgroundColor
  themeConfig.isDark = template.isDark
}

// Logo 上传处理
const logoFile = ref<File | null>(null)
const handleLogoChange = (file: UploadFile) => {
  if (file.raw) {
    logoPreviewUrl.value = URL.createObjectURL(file.raw)
    logoFile.value = file.raw
  }
}

// Banner 预览处理
const handleBannerChange = (file: UploadFile, fileList: UploadFile[]) => {
  bannerList.value = fileList.map(f => ({
    ...f,
    response: {
      ...(typeof f.response === 'object' && f.response ? f.response : {}),
      previewUrl: f.raw ? URL.createObjectURL(f.raw) : ((f.response as any)?.previewUrl || f.url || ''),
    },
  }))
  // 同步更新 themeConfig.banners
  themeConfig.banners = bannerList.value
    .map(f => getPersistedAssetUrl(f.url))
    .filter(Boolean)
}

// Banner 删除处理
const handleBannerRemove = (file: UploadFile, fileList: UploadFile[]) => {
  bannerList.value = fileList
  // 同步更新 themeConfig.banners
  themeConfig.banners = fileList
    .map(f => getPersistedAssetUrl(f.url))
    .filter(Boolean)
}

// 获取Banner预览URL
const getBannerPreviewUrl = (banner: UploadFile): string => {
  const previewUrl = (banner.response as any)?.previewUrl
  if (previewUrl) return previewUrl
  if (banner.url) return banner.url
  if (banner.raw) return URL.createObjectURL(banner.raw)
  return ''
}

// 店铺列表展示图上传处理
const listImageFile = ref<File | null>(null)
const handleListImageChange = (file: UploadFile) => {
  if (file.raw) {
    listImagePreviewUrl.value = URL.createObjectURL(file.raw)
    listImageFile.value = file.raw
  }
}

// 重置配置
const handleReset = async () => {
  try {
    await ElMessageBox.confirm('确定要重置所有配置吗？未保存的修改将丢失。', '确认重置', {
      type: 'warning',
    })
    if (originalConfig.value) {
      Object.assign(themeConfig, originalConfig.value)
      await syncImagePreviewUrls()
    }
    selectedTemplate.value = 'obsidian'
    ElMessage.success('已重置为上次保存的配置')
  } catch {
    // 取消操作
  }
}

// 生成预览二维码
const handlePreviewQrcode = async () => {
  qrcodeVisible.value = true
  qrcodeUrl.value = ''
  
  // 模拟生成二维码
  setTimeout(() => {
    // 实际项目中这里调用后端 API 生成小程序码
    qrcodeUrl.value = 'data:image/svg+xml,' + encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
        <rect fill="#fff" width="200" height="200"/>
        <text x="100" y="100" text-anchor="middle" fill="#999" font-size="14">预览二维码</text>
      </svg>
    `)
  }, 1500)
}

// 上传文件并返回URL
const uploadFile = async (file: File, type: string): Promise<string> => {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('type', type)
  
  try {
    const res = await settingsApi.uploadFile(file, type as 'logo' | 'banner' | 'images')
    return res.url
  } catch (error) {
    console.error('上传失败:', error)
    throw error
  }
}

// 保存配置
const handleSave = async () => {
  if (isUnmounted) return // 组件已卸载，不执行
  
  if (!themeConfig.shopName) {
    ElMessage.warning('请输入店铺名称')
    return
  }

  try {
    saving.value = true
    
    // 先上传logo（如果是本地文件）
    let logoUrl = themeConfig.logoUrl || ''
    if (logoFile.value) {
      try {
        logoUrl = await uploadFile(logoFile.value, 'logo')
      } catch {
        if (!isUnmounted) ElMessage.error('Logo图片上传失败')
        return
      }
    } else if (logoUrl && logoUrl.startsWith('blob:')) {
      logoUrl = ''
    }
    
    // 处理banner上传
    let bannerUrl = ''
    if (bannerList.value.length > 0) {
      const firstBanner = bannerList.value[0]
      if (firstBanner.raw) {
        try {
          bannerUrl = await uploadFile(firstBanner.raw, 'banner')
        } catch {
          if (!isUnmounted) ElMessage.error('Banner图片上传失败')
          return
        }
      } else if (firstBanner.url && !firstBanner.url.startsWith('blob:')) {
        bannerUrl = firstBanner.url
      }
    }
    // 如果没有banner，使用现有配置中的bannerUrl（避免清空已有banner）
    if (!bannerUrl && themeConfig.banners && themeConfig.banners.length > 0) {
      const existingBanner = themeConfig.banners[0]
      if (existingBanner && !existingBanner.startsWith('blob:')) {
        bannerUrl = existingBanner
      }
    }
    
    // 调用后端API保存配置 - 确保所有颜色都转换为hex格式
    const data = {
      storeName: themeConfig.shopName || '',
      coachLabel: themeConfig.coachLabel || '教练',
      primaryColor: rgbaToHex(themeConfig.primaryColor),
      secondaryColor: rgbaToHex(themeConfig.accentColor),
      backgroundColor: rgbaToHex(themeConfig.backgroundColor),
      isDark: Boolean(themeConfig.isDark),
      logoUrl: logoUrl,
      bannerUrl: bannerUrl,
      listImage: '',
    }
    
    // 处理展示图上传
    if (listImageFile.value) {
      try {
        data.listImage = await uploadFile(listImageFile.value, 'images')
      } catch {
        if (!isUnmounted) ElMessage.error('展示图上传失败')
        return
      }
    } else if (themeConfig.listImageUrl && !themeConfig.listImageUrl.startsWith('blob:')) {
      data.listImage = themeConfig.listImageUrl
    }
    
    await themeApi.saveConfig(data)
    
    if (isUnmounted) return // 再次检查
    
    themeConfig.logoUrl = logoUrl
    themeConfig.banners = bannerUrl ? [bannerUrl] : []
    themeConfig.listImageUrl = data.listImage
    logoFile.value = null
    listImageFile.value = null
    await syncImagePreviewUrls()

    // 更新原始配置
    originalConfig.value = JSON.parse(JSON.stringify(themeConfig))
    
    ElMessage.success('配置已保存')
  } catch (error: any) {
    console.error('保存失败:', error)
    if (!isUnmounted) {
      ElMessage.error(error?.message || '保存失败，请重试')
    }
  } finally {
    if (!isUnmounted) {
      saving.value = false
    }
  }
}

// 重新提交审核
const handleResubmit = () => {
  reviewStatus.value = 'NONE'
  handleSave()
}

// 加载配置
const loadConfig = async () => {
  if (isUnmounted) return
  try {
    const res = await themeApi.getConfig()
    if (isUnmounted) return // 异步操作完成后再次检查
    if (res) {
      themeConfig.shopName = res.storeName || '跃顶TOPLEAD'
      themeConfig.coachLabel = res.coachLabel || '教练'
      themeConfig.primaryColor = res.primaryColor || '#d7c690'
      themeConfig.accentColor = res.secondaryColor || '#9f905e'
      themeConfig.backgroundColor = res.backgroundColor || '#131313'
      themeConfig.isDark = res.isDark !== false
      themeConfig.logoUrl = res.logoUrl || ''
      themeConfig.listImageUrl = res.listImage || ''
      if (res.bannerUrl) {
        themeConfig.banners = [res.bannerUrl]
        bannerList.value = [{ 
          name: 'banner', 
          url: res.bannerUrl,
          uid: Date.now()
        } as any]
      } else {
        themeConfig.banners = []
        bannerList.value = []
      }
      const matchedTemplate = templates.value.find(
        t => t.primaryColor === themeConfig.primaryColor && 
             t.backgroundColor === themeConfig.backgroundColor
      )
      if (matchedTemplate) {
        selectedTemplate.value = matchedTemplate.id
      }
    }
    if (!isUnmounted) {
      await syncImagePreviewUrls()
      originalConfig.value = JSON.parse(JSON.stringify(themeConfig))
    }
    console.log('加载主题配置:', res)
  } catch (error) {
    console.error('加载配置失败', error)
    if (!isUnmounted) {
      originalConfig.value = JSON.parse(JSON.stringify(themeConfig))
    }
  }
}

// 监听路由离开 - 使用安全的方式
const stopWatch = watch(hasUnsavedChanges, (val) => {
  if (isUnmounted) return // 组件已卸载，不执行
  if (val) {
    window.onbeforeunload = () => '您有未保存的修改，确定要离开吗？'
  } else {
    window.onbeforeunload = null
  }
})

onMounted(() => {
  isUnmounted = false
  loadConfig()
})

// 组件卸载时清理
onUnmounted(() => {
  isUnmounted = true
  // 清理 watch
  stopWatch()
  // 清理 window.onbeforeunload
  window.onbeforeunload = null
})
</script>

<style scoped lang="scss">
.theme-page {
  min-height: 100%;
  display: flex;
  flex-direction: column;
}

// 审核状态横幅
.review-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 20px;
  margin-bottom: 20px;
  border-radius: 8px;
  font-size: 14px;

  &.review-pending {
    background: #fef3cd;
    color: #856404;
  }

  &.review-approved {
    background: #d4edda;
    color: #155724;
  }

  &.review-rejected {
    background: #f8d7da;
    color: #721c24;
  }
}

// 主内容区
.theme-content {
  display: grid;
  grid-template-columns: 1fr 400px;
  gap: 20px;
  flex: 1;
  margin-bottom: 80px;
}

// 左侧配置面板
.config-panel {
  .card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-weight: 600;
  }
}

.config-form {
  :deep(.el-form-item__label) {
    font-weight: 500;
    color: #374151;
  }
}

// 模板选择网格
.template-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.template-card {
  cursor: pointer;
  border: 2px solid transparent;
  border-radius: 12px;
  padding: 12px;
  transition: all 0.2s;
  background: #fafafa;

  &:hover {
    border-color: #e5e7eb;
    transform: translateY(-2px);
  }

  &.active {
    border-color: var(--el-color-primary);
    background: rgba(17, 24, 39, 0.04);
  }

  .template-preview {
    width: 100%;
    height: 80px;
    border-radius: 8px;
    position: relative;
    overflow: hidden;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  }

  .template-header {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 20px;
    opacity: 0.9;
  }

  .template-accent {
    position: absolute;
    bottom: 8px;
    right: 8px;
    width: 24px;
    height: 24px;
    border-radius: 6px;
    opacity: 0.8;
  }

  .template-content {
    position: absolute;
    top: 28px;
    left: 8px;
    right: 8px;
    bottom: 8px;
  }

  .template-card-inner {
    width: 60%;
    height: 100%;
    border: 2px solid;
    border-radius: 4px;
    opacity: 0.5;
  }

  .template-dark-badge {
    position: absolute;
    top: 4px;
    right: 4px;
    background: rgba(0, 0, 0, 0.6);
    color: white;
    font-size: 10px;
    padding: 2px 6px;
    border-radius: 4px;
  }

  .template-name {
    display: block;
    text-align: center;
    font-size: 13px;
    font-weight: 600;
    color: #374151;
    margin-top: 8px;
  }

  .template-desc {
    display: block;
    text-align: center;
    font-size: 11px;
    color: #9ca3af;
    margin-top: 4px;
    line-height: 1.4;
  }
}

// 颜色选择器行
.color-picker-row {
  display: flex;
  align-items: center;
  gap: 12px;

  .color-value {
    font-family: monospace;
    font-size: 13px;
    color: #6b7280;
    min-width: 80px;
  }

  .color-input {
    width: 100px;
  }
}

// Logo 上传
.logo-uploader {
  :deep(.el-upload) {
    border: 2px dashed #e5e7eb;
    border-radius: 8px;
    cursor: pointer;
    overflow: hidden;
    transition: border-color 0.2s;

    &:hover {
      border-color: var(--el-color-primary);
    }
  }
}

.logo-preview {
  width: 120px;
  height: 120px;
  position: relative;

  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .logo-overlay {
    position: absolute;
    inset: 0;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: white;
    opacity: 0;
    transition: opacity 0.2s;

    .el-icon {
      font-size: 24px;
      margin-bottom: 4px;
    }
  }

  &:hover .logo-overlay {
    opacity: 1;
  }
}

.logo-placeholder {
  width: 120px;
  height: 120px;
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

// Banner 上传
.banner-uploader {
  :deep(.el-upload-list--picture-card .el-upload-list__item),
  :deep(.el-upload--picture-card) {
    width: 120px;
    height: 80px;
    border-radius: 8px;
  }
}

.upload-tip {
  font-size: 12px;
  color: #9ca3af;
  margin-top: 8px;
}

// 店铺列表展示图上传
.list-image-uploader {
  :deep(.el-upload) {
    border: 2px dashed #e5e7eb;
    border-radius: 8px;
    cursor: pointer;
    overflow: hidden;
    transition: border-color 0.2s;

    &:hover {
      border-color: var(--el-color-primary);
    }
  }
}

.list-image-preview {
  width: 200px;
  height: 120px;
  position: relative;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .list-image-overlay {
    position: absolute;
    inset: 0;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: white;
    opacity: 0;
    transition: opacity 0.2s;

    .el-icon {
      font-size: 24px;
      margin-bottom: 4px;
    }
  }

  &:hover .list-image-overlay {
    opacity: 1;
  }
}

.list-image-placeholder {
  width: 200px;
  height: 120px;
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

// 右侧预览面板
.preview-panel {
  .card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
}

// 手机模拟器
.phone-simulator {
  display: flex;
  justify-content: center;
  padding: 20px 0;
}

.phone-frame {
  width: 300px;
  height: 600px;
  background: #1f2937;
  border-radius: 36px;
  padding: 12px;
  position: relative;
}

.phone-notch {
  width: 100px;
  height: 24px;
  background: #1f2937;
  border-radius: 0 0 12px 12px;
  position: absolute;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 10;
}

.phone-screen {
  width: 100%;
  height: 100%;
  background: var(--preview-bg, #F5F3EF);
  border-radius: 28px;
  overflow: hidden;
  position: relative;
  display: flex;
  flex-direction: column;
}

// 预览内容样式
.preview-header {
  padding: 40px 16px 16px;
  color: white;
  display: flex;
  align-items: center;
  gap: 10px;

  &.profile-header {
    padding: 50px 16px 20px;
    flex-direction: column;
    align-items: flex-start;
  }

  .preview-logo {
    width: 32px;
    height: 32px;
    border-radius: 6px;
    overflow: hidden;
    background: rgba(255, 255, 255, 0.2);

    img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
  }

  .logo-placeholder-small {
    width: 100%;
    height: 100%;
    background: rgba(255, 255, 255, 0.3);
  }

  .preview-shop-name {
    font-size: 16px;
    font-weight: 600;
  }
}

.preview-banner {
  padding: 12px;

  .banner-slide {
    height: 100px;
    border-radius: 8px;
    overflow: hidden;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  .banner-placeholder {
    height: 100px;
    background: #e5e7eb;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #9ca3af;
    font-size: 12px;
  }
}

.preview-section {
  padding: 12px;

  .section-title {
    font-size: 14px;
    font-weight: 600;
    color: #374151;
    margin-bottom: 10px;
  }
}

.course-cards {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

.course-card {
  background: white;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);

  .course-img {
    height: 60px;
    background: linear-gradient(135deg, #e5e7eb, #d1d5db);
  }

  .course-info {
    padding: 8px;

    .course-name {
      font-size: 11px;
      color: #374151;
      margin-bottom: 4px;
    }

    .course-price {
      font-size: 13px;
      font-weight: 600;
    }
  }
}

// 课程页预览
.preview-tabs {
  display: flex;
  gap: 16px;
  padding: 12px 16px;
  background: white;

  .tab {
    font-size: 13px;
    color: #6b7280;
    padding-bottom: 6px;

    &.active {
      font-weight: 600;
      border-bottom: 2px solid;
    }
  }
}

.preview-course-list {
  flex: 1;
  padding: 12px;
  overflow-y: auto;
}

.course-item {
  display: flex;
  gap: 10px;
  background: white;
  border-radius: 8px;
  padding: 10px;
  margin-bottom: 10px;

  .course-thumb {
    width: 70px;
    height: 70px;
    border-radius: 6px;
    background: linear-gradient(135deg, #e5e7eb, #d1d5db);
    flex-shrink: 0;
  }

  .course-detail {
    flex: 1;
    display: flex;
    flex-direction: column;

    .course-title {
      font-size: 13px;
      font-weight: 500;
      color: #374151;
    }

    .course-meta {
      font-size: 11px;
      color: #9ca3af;
      margin-top: 4px;
    }

    .course-bottom {
      margin-top: auto;
      display: flex;
      justify-content: space-between;
      align-items: center;

      .price {
        font-size: 13px;
        font-weight: 600;
      }

      .btn {
        font-size: 11px;
        color: white;
        padding: 4px 10px;
        border-radius: 4px;
      }
    }
  }
}

// 个人中心预览
.profile-avatar {
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.3);
  margin-bottom: 8px;
}

.profile-info {
  .profile-name {
    font-size: 16px;
    font-weight: 600;
    margin-bottom: 6px;
  }

  .profile-vip {
    display: inline-block;
    font-size: 11px;
    padding: 2px 8px;
    border-radius: 10px;
  }
}

.preview-stats {
  display: flex;
  justify-content: space-around;
  padding: 16px;
  background: white;
  margin: 12px;
  border-radius: 8px;

  .stat-item {
    text-align: center;

    .stat-value {
      font-size: 20px;
      font-weight: 600;
    }

    .stat-label {
      font-size: 11px;
      color: #9ca3af;
      margin-top: 4px;
    }
  }
}

.preview-menu {
  background: white;
  margin: 0 12px;
  border-radius: 8px;

  .menu-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 14px 16px;
    font-size: 13px;
    color: #374151;
    border-bottom: 1px solid #f3f4f6;

    &:last-child {
      border-bottom: none;
    }

    .arrow {
      color: #9ca3af;
    }
  }
}

// 底部 TabBar
.preview-tabbar {
  display: flex;
  justify-content: space-around;
  align-items: center;
  height: 50px;
  background: white;
  border-top: 1px solid #f3f4f6;
  margin-top: auto;

  .tabbar-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;

    .tabbar-icon {
      width: 20px;
      height: 20px;
      background: #e5e7eb;
      border-radius: 4px;
    }

    span {
      font-size: 10px;
      color: #9ca3af;
    }

    &.active {
      .tabbar-icon {
        background: currentColor;
        opacity: 0.3;
      }
    }
  }
}

// 底部操作栏
.action-bar {
  position: fixed;
  bottom: 0;
  left: 200px;
  right: 0;
  padding: 16px 24px;
  background: white;
  border-top: 1px solid #e5e7eb;
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  z-index: 100;
}

// 二维码弹窗
.qrcode-content {
  text-align: center;
  padding: 20px;
}

.qrcode-placeholder {
  width: 200px;
  height: 200px;
  margin: 0 auto 16px;
  background: #f9fafb;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;

  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .qrcode-loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    color: #9ca3af;

    .el-icon {
      font-size: 32px;
    }
  }
}

.qrcode-tip {
  font-size: 14px;
  color: #374151;
  margin-bottom: 8px;
}

.qrcode-expire {
  font-size: 12px;
  color: #9ca3af;
}

// 响应式
@media (max-width: 1200px) {
  .theme-content {
    grid-template-columns: 1fr;
  }

  .preview-panel {
    order: -1;
  }

  .action-bar {
    left: 0;
  }
}
</style>
