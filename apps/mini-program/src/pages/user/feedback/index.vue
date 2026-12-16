<template>
  <view class="feedback-page" :style="pageStyle">
    <PageTopBar title="意见反馈" fallback-url="/pages/user/profile/index" />

    <scroll-view scroll-y class="feedback-page__scroll">
      <view class="feedback-page__inner">
        <view class="feedback-page__hero">
          <text class="feedback-page__eyebrow">FEEDBACK</text>
          <text class="feedback-page__title">告诉我们哪里还不够好</text>
          <text class="feedback-page__subtitle">
            你可以提交界面问题、功能建议、预约异常或门店使用体验反馈。
          </text>
        </view>

        <view class="feedback-page__section">
          <text class="feedback-page__section-title">反馈类型</text>
          <view class="feedback-page__chips">
            <view
              v-for="type in feedbackTypes"
              :key="type.value"
              class="feedback-page__chip"
              :class="{ 'feedback-page__chip--active': formData.type === type.value }"
              @tap="selectType(type.value)"
            >
              {{ type.label }}
            </view>
          </view>
        </view>

        <view class="feedback-page__section">
          <view class="feedback-page__section-head">
            <text class="feedback-page__section-title">反馈内容</text>
            <text class="feedback-page__count">{{ formData.content.length }}/500</text>
          </view>
          <textarea
            v-model="formData.content"
            class="feedback-page__textarea"
            maxlength="500"
            :show-confirm-bar="false"
            placeholder="请尽量描述清楚页面位置、操作步骤和出现的问题，便于我们快速处理。"
          />
        </view>

        <view class="feedback-page__section">
          <text class="feedback-page__section-title">补充图片</text>
          <text class="feedback-page__section-tip">最多上传 3 张截图，帮助我们更快定位问题。</text>
          <view class="feedback-page__images">
            <view
              v-for="(image, index) in formData.images"
              :key="image"
              class="feedback-page__image-item"
            >
              <RemoteImage :src="image" mode="aspectFill" class="feedback-page__image" />
              <view class="feedback-page__image-delete" @tap="deleteImage(index)">×</view>
            </view>

            <view
              v-if="formData.images.length < 3"
              class="feedback-page__image-upload"
              @tap="chooseImages"
            >
              <text class="feedback-page__upload-plus">+</text>
              <text class="feedback-page__upload-text">{{ uploading ? '上传中...' : '添加截图' }}</text>
            </view>
          </view>
        </view>

        <view class="feedback-page__section">
          <text class="feedback-page__section-title">联系方式</text>
          <input
            v-model="formData.contact"
            class="feedback-page__input"
            type="text"
            placeholder="选填，手机号或微信号"
          />
        </view>
      </view>
    </scroll-view>

    <view class="feedback-page__footer">
      <ThemeButton
        type="primary"
        size="large"
        block
        :loading="submitting"
        :disabled="uploading"
        @click="submitFeedback"
      >
        提交反馈
      </ThemeButton>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import PageTopBar from '@/components/page-top-bar.vue'
import RemoteImage from '@/components/remote-image.vue'
import ThemeButton from '@/components/theme-button.vue'
import { getApiOrigin } from '@/services/api'
import { post } from '@/utils/request'
import { usePageTheme } from '@/utils/page-theme'

const { pageStyle } = usePageTheme()
const feedbackTypes = [
  { label: '功能建议', value: 'SUGGESTION' },
  { label: 'Bug 报告', value: 'BUG' },
  { label: '预约异常', value: 'BOOKING' },
  { label: '其他', value: 'OTHER' },
]

const formData = ref({
  type: 'SUGGESTION',
  content: '',
  images: [] as string[],
  contact: '',
})

const uploading = ref(false)
const submitting = ref(false)

const selectType = (type: string) => {
  formData.value.type = type
}

const uploadImageFile = async (filePath: string) => {
  const origin = getApiOrigin()
  const tenantId = String(uni.getStorageSync('tenantId') || '')
  const token = String(uni.getStorageSync('token') || '')

  return await new Promise<string>((resolve, reject) => {
    uni.uploadFile({
      url: `${origin}/api/upload`,
      filePath,
      name: 'file',
      formData: {
        type: 'images',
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

const chooseImages = () => {
  if (uploading.value) return

  uni.chooseImage({
    count: 3 - formData.value.images.length,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success: async (res) => {
      uploading.value = true
      uni.showLoading({
        title: '上传图片中...',
        mask: true,
      })

      try {
        for (const filePath of res.tempFilePaths) {
          const url = await uploadImageFile(filePath)
          formData.value.images.push(url)
        }
        uni.showToast({
          title: '上传成功',
          icon: 'success',
        })
      } catch (error) {
        console.error('chooseImages failed', error)
        uni.showToast({
          title: '图片上传失败',
          icon: 'none',
        })
      } finally {
        uploading.value = false
        uni.hideLoading()
      }
    },
  })
}

const deleteImage = (index: number) => {
  formData.value.images.splice(index, 1)
}

const submitFeedback = async () => {
  if (!uni.getStorageSync('token')) {
    uni.navigateTo({ url: '/pages/common/login/login' })
    return
  }

  if (!formData.value.content.trim()) {
    uni.showToast({
      title: '请输入反馈内容',
      icon: 'none',
    })
    return
  }

  if (formData.value.content.trim().length < 10) {
    uni.showToast({
      title: '反馈内容至少 10 个字',
      icon: 'none',
    })
    return
  }

  submitting.value = true
  try {
    await post('/feedback', {
      type: formData.value.type,
      content: formData.value.content.trim(),
      images: formData.value.images.join(','),
      contact: formData.value.contact.trim(),
    }, {
      showLoading: true,
      loadingText: '正在提交...',
    })

    uni.showToast({
      title: '反馈已提交',
      icon: 'success',
    })

    formData.value = {
      type: 'SUGGESTION',
      content: '',
      images: [],
      contact: '',
    }

    setTimeout(() => {
      uni.navigateBack()
    }, 300)
  } catch (error) {
    console.error('submitFeedback failed', error)
  } finally {
    submitting.value = false
  }
}
</script>

<style lang="scss" scoped>
.feedback-page {
  min-height: 100vh;

  &__scroll {
    height: 100vh;
  }

  &__inner {
    padding: 24rpx 24rpx calc(180rpx + env(safe-area-inset-bottom));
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
    line-height: 1.24;
    font-weight: 900;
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
    padding: 28rpx 24rpx;
  }

  &__section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16rpx;
  }

  &__section-title {
    display: block;
    font-size: 28rpx;
    font-weight: 700;
    color: var(--text-color);
  }

  &__section-tip,
  &__count {
    font-size: 22rpx;
    color: var(--text-muted);
  }

  &__section-tip {
    display: block;
    margin-top: 8rpx;
  }

  &__chips {
    margin-top: 18rpx;
    display: flex;
    flex-wrap: wrap;
    gap: 14rpx;
  }

  &__chip {
    min-width: 150rpx;
    padding: 18rpx 24rpx;
    text-align: center;
    border-radius: 999rpx;
    border: 1rpx solid var(--border-color);
    background: var(--surface-low-color);
    font-size: 24rpx;
    color: var(--text-secondary);
  }

  &__chip--active {
    color: #221b13;
    border-color: transparent;
    background: linear-gradient(135deg, var(--primary-color), var(--secondary-color));
  }

  &__textarea,
  &__input {
    width: 100%;
    margin-top: 18rpx;
    padding: 24rpx;
    border-radius: 22rpx;
    background: var(--surface-low-color);
    color: var(--text-color);
    font-size: 26rpx;
  }

  &__textarea {
    min-height: 280rpx;
    line-height: 1.7;
  }

  &__images {
    margin-top: 18rpx;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14rpx;
  }

  &__image-item,
  &__image-upload {
    position: relative;
    aspect-ratio: 1 / 1;
    border-radius: 22rpx;
    overflow: hidden;
    background: var(--surface-low-color);
  }

  &__image {
    width: 100%;
    height: 100%;
  }

  &__image-delete {
    position: absolute;
    top: 10rpx;
    right: 10rpx;
    width: 40rpx;
    height: 40rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.56);
    color: #fff;
    font-size: 26rpx;
  }

  &__image-upload {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    border: 1rpx dashed var(--border-color);
    color: var(--text-muted);
  }

  &__upload-plus {
    font-size: 56rpx;
    line-height: 1;
    color: var(--primary-color);
  }

  &__upload-text {
    margin-top: 8rpx;
    font-size: 22rpx;
  }

  &__footer {
    position: fixed;
    left: 24rpx;
    right: 24rpx;
    bottom: calc(24rpx + env(safe-area-inset-bottom));
  }
}
</style>
