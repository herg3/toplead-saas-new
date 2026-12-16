<template>
  <view class="profile-edit-page" :style="pageStyle">
    <PageTopBar title="编辑资料" fallback-url="/pages/user/settings/index" />

    <LoadingSpinner v-if="loading" text="正在加载资料..." />

    <scroll-view v-else scroll-y class="profile-edit-page__scroll">
      <view class="profile-edit-page__inner">
        <view class="profile-edit-page__hero">
          <text class="profile-edit-page__eyebrow">PROFILE</text>
          <text class="profile-edit-page__title">更新你的基础资料</text>
          <text class="profile-edit-page__subtitle">
            头像和昵称会同步显示在个人中心、预约记录与门店服务场景中。
          </text>
        </view>

        <view class="profile-edit-page__section">
          <view class="profile-edit-page__item profile-edit-page__item--avatar" @tap="uploadAvatar">
            <view class="profile-edit-page__item-main">
              <text class="profile-edit-page__label">头像</text>
              <text class="profile-edit-page__desc">点击上传新的头像图片</text>
            </view>
            <view class="profile-edit-page__avatar-wrap">
              <RemoteImage
                :src="avatarPreviewUrl"
                mode="aspectFill"
                class="profile-edit-page__avatar"
                fallback="/static/avatar-default.png"
              />
              <text class="profile-edit-page__arrow">›</text>
            </view>
          </view>

          <view class="profile-edit-page__item">
            <text class="profile-edit-page__label">昵称</text>
            <input
              v-model="formData.nickname"
              class="profile-edit-page__input"
              type="nickname"
              maxlength="20"
              placeholder="请输入昵称"
            />
          </view>

          <view class="profile-edit-page__item" @tap="openGenderPicker">
            <view class="profile-edit-page__item-main">
              <text class="profile-edit-page__label">性别</text>
              <text class="profile-edit-page__desc">{{ getGenderText(formData.gender) }}</text>
            </view>
            <text class="profile-edit-page__arrow">›</text>
          </view>

          <view class="profile-edit-page__item">
            <text class="profile-edit-page__label">生日</text>
            <picker mode="date" :value="formData.birthday" :end="today" @change="onBirthdayChange">
              <view class="profile-edit-page__picker">
                <text class="profile-edit-page__picker-text">
                  {{ formData.birthday || '请选择生日' }}
                </text>
                <text class="profile-edit-page__arrow">›</text>
              </view>
            </picker>
          </view>

          <view class="profile-edit-page__item">
            <text class="profile-edit-page__label">手机号</text>
            <text class="profile-edit-page__static">{{ formData.phone || '未绑定' }}</text>
          </view>
        </view>
      </view>
    </scroll-view>

    <view v-if="!loading" class="profile-edit-page__footer">
      <ThemeButton
        type="primary"
        size="large"
        block
        :loading="saving"
        @click="saveUserInfo"
      >
        保存资料
      </ThemeButton>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import LoadingSpinner from '@/components/loading-spinner.vue'
import PageTopBar from '@/components/page-top-bar.vue'
import RemoteImage from '@/components/remote-image.vue'
import ThemeButton from '@/components/theme-button.vue'
import { getApiOrigin } from '@/services/api'
import { getProfile, updateProfile } from '@/services/auth-service'
import { useUserStore } from '@/store/user'
import { usePageTheme } from '@/utils/page-theme'

type GenderValue = 'MALE' | 'FEMALE' | 'UNKNOWN'

const userStore = useUserStore()
const { pageStyle } = usePageTheme()
const loading = ref(false)
const saving = ref(false)
const avatarPreviewUrl = ref('')

const formData = ref({
  avatar: '',
  nickname: '',
  gender: 'UNKNOWN' as GenderValue,
  birthday: '',
  phone: '',
})

const genderOptions = [
  { label: '男', value: 'MALE' as GenderValue },
  { label: '女', value: 'FEMALE' as GenderValue },
  { label: '保密', value: 'UNKNOWN' as GenderValue },
]

const today = computed(() => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
})

const getGenderText = (gender: GenderValue) => {
  return genderOptions.find((item) => item.value === gender)?.label || '保密'
}

const mapGenderToApiValue = (gender: GenderValue) => {
  if (gender === 'MALE') return 1
  if (gender === 'FEMALE') return 0
  return undefined
}

const mapApiGenderToValue = (gender: unknown): GenderValue => {
  if (gender === 1 || gender === '1' || gender === 'MALE') return 'MALE'
  if (gender === 0 || gender === '0' || gender === 'FEMALE') return 'FEMALE'
  return 'UNKNOWN'
}

const loadUserInfo = async () => {
  loading.value = true
  try {
    const latestUserInfo = await getProfile()
    userStore.updateInfo(latestUserInfo as any)
    const userInfo = (latestUserInfo || userStore.userInfo) as Record<string, any> | null
    if (userInfo) {
      formData.value = {
        avatar: String(userInfo.avatarRaw || userInfo.avatar || ''),
        nickname: String(userInfo.nickname || ''),
        gender: mapApiGenderToValue(userInfo.gender),
        birthday: String(userInfo.birthday || ''),
        phone: String(userInfo.phone || ''),
      }
      avatarPreviewUrl.value = String(userInfo.avatar || formData.value.avatar || '')
    }
  } catch (error) {
    console.error('loadUserInfo failed', error)
    uni.showToast({
      title: '加载失败',
      icon: 'none',
    })
  } finally {
    loading.value = false
  }
}

const uploadAvatarFile = async (filePath: string) => {
  const origin = getApiOrigin()
  const tenantId = String(uni.getStorageSync('tenantId') || '')
  const token = String(uni.getStorageSync('token') || '')

  return await new Promise<string>((resolve, reject) => {
    uni.uploadFile({
      url: `${origin}/api/upload/avatar?type=avatar`,
      filePath,
      name: 'file',
      formData: {
        type: 'avatar',
      },
      header: {
        Authorization: token ? `Bearer ${token}` : '',
        'X-Tenant-Id': tenantId,
      },
      success: (res) => {
        try {
          const parsed = JSON.parse(res.data || '{}')
          const url = parsed?.url || parsed?.data?.url
          if (res.statusCode >= 200 && res.statusCode < 300 && url) {
            resolve(url)
            return
          }
          reject(new Error(parsed?.message || '上传失败'))
        } catch (error) {
          reject(error)
        }
      },
      fail: reject,
    })
  })
}

const uploadAvatar = () => {
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success: async (res) => {
      uni.showLoading({
        title: '上传头像中...',
        mask: true,
      })

      try {
        const url = await uploadAvatarFile(res.tempFilePaths[0])
        formData.value.avatar = url
        avatarPreviewUrl.value = url
        uni.showToast({
          title: '头像已更新',
          icon: 'success',
        })
      } catch (error) {
        console.error('uploadAvatar failed', error)
        uni.showToast({
          title: '上传失败',
          icon: 'none',
        })
      } finally {
        uni.hideLoading()
      }
    },
  })
}

const openGenderPicker = () => {
  uni.showActionSheet({
    itemList: genderOptions.map((item) => item.label),
    success: (res) => {
      formData.value.gender = genderOptions[res.tapIndex]?.value || 'UNKNOWN'
    },
  })
}

const onBirthdayChange = (e: any) => {
  formData.value.birthday = String(e.detail.value || '')
}

const saveUserInfo = async () => {
  if (!formData.value.nickname.trim()) {
    uni.showToast({
      title: '请输入昵称',
      icon: 'none',
    })
    return
  }

  saving.value = true
  try {
    const result = await updateProfile({
      nickname: formData.value.nickname.trim(),
      avatar: formData.value.avatar,
      gender: mapGenderToApiValue(formData.value.gender) as any,
      birthday: formData.value.birthday || undefined,
    } as any)

    userStore.updateInfo({
      ...(result || {}),
      nickname: formData.value.nickname.trim(),
      avatar: avatarPreviewUrl.value || formData.value.avatar,
      avatarRaw: formData.value.avatar,
    } as any)

    uni.showToast({
      title: '保存成功',
      icon: 'success',
    })

    setTimeout(() => {
      uni.navigateBack()
    }, 300)
  } catch (error) {
    console.error('saveUserInfo failed', error)
  } finally {
    saving.value = false
  }
}

onLoad(() => {
  loadUserInfo()
})
</script>

<style lang="scss" scoped>
.profile-edit-page {
  height: 100vh;
  display: flex;
  flex-direction: column;

  &__scroll {
    flex: 1;
    min-height: 0;
    height: auto;
  }

  &__inner {
    padding: 24rpx 24rpx calc(200rpx + env(safe-area-inset-bottom));
  }

  &__hero,
  &__section {
    border-radius: 28rpx;
    border: 1rpx solid var(--border-color);
    background: var(--surface-color);
    box-shadow: var(--card-shadow);
  }

  &__hero {
    padding: 32rpx 28rpx;
    background:
      linear-gradient(135deg, var(--primary-soft-color), var(--secondary-soft-color)),
      var(--surface-color);
  }

  &__eyebrow {
    display: block;
    font-size: 18rpx;
    letter-spacing: 3rpx;
    color: var(--primary-color);
  }

  &__title {
    display: block;
    margin-top: 14rpx;
    font-size: 38rpx;
    font-weight: 900;
    line-height: 1.24;
    color: var(--text-color);
  }

  &__subtitle {
    display: block;
    margin-top: 12rpx;
    font-size: 24rpx;
    line-height: 1.7;
    color: var(--text-secondary);
  }

  &__section {
    margin-top: 22rpx;
    overflow: hidden;
  }

  &__item {
    padding: 28rpx 24rpx;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18rpx;
  }

  &__item + &__item {
    border-top: 1rpx solid var(--border-color);
  }

  &__item--avatar {
    align-items: center;
  }

  &__item-main {
    flex: 1;
    min-width: 0;
  }

  &__label {
    display: block;
    font-size: 28rpx;
    font-weight: 700;
    color: var(--text-color);
  }

  &__desc,
  &__static,
  &__picker-text {
    font-size: 24rpx;
    color: var(--text-secondary);
  }

  &__desc {
    display: block;
    margin-top: 8rpx;
    line-height: 1.6;
  }

  &__avatar-wrap,
  &__picker {
    display: flex;
    align-items: center;
    gap: 14rpx;
  }

  &__avatar {
    width: 104rpx;
    height: 104rpx;
    border-radius: 22rpx;
  }

  &__input {
    flex: 1;
    text-align: right;
    font-size: 26rpx;
    color: var(--text-color);
  }

  &__arrow {
    font-size: 32rpx;
    line-height: 1;
    color: var(--text-muted);
  }

  &__footer {
    position: fixed;
    left: 24rpx;
    right: 24rpx;
    bottom: calc(24rpx + env(safe-area-inset-bottom));
    z-index: 90;
  }
}
</style>
