<template>
  <view class="upload-image">
    <!-- 上传区域 -->
    <view v-if="!imageUrl" class="upload-image__area" @click="chooseImage">
      <view class="upload-image__icon">📷</view>
      <view class="upload-image__text">点击上传图片</view>
      <view class="upload-image__hint">最大 2MB</view>
    </view>
    
    <!-- 图片预览 -->
    <view v-else class="upload-image__preview">
      <image
        :src="imageUrl"
        mode="aspectFill"
        class="upload-image__image"
        @click="previewImage"
      />
      
      <!-- 删除按钮 -->
      <view class="upload-image__delete" @click.stop="deleteImage">
        <text class="upload-image__delete-icon">✕</text>
      </view>
      
      <!-- 审核状态 -->
      <view v-if="auditStatus" class="upload-image__status" :class="`upload-image__status--${auditStatus}`">
        <text v-if="auditStatus === 'pending'">审核中...</text>
        <text v-else-if="auditStatus === 'approved'">✓ 已通过</text>
        <text v-else-if="auditStatus === 'rejected'">✕ 未通过</text>
      </view>
      
      <!-- 上传进度 -->
      <view v-if="uploading" class="upload-image__progress">
        <view class="upload-image__progress-bar" :style="{ width: progress + '%' }"></view>
        <text class="upload-image__progress-text">{{ progress }}%</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
/**
 * 文件路径: src/components/UploadImage.vue
 * 功能: 图片上传组件
 * 
 * @example
 * <UploadImage @success="handleUploadSuccess" />
 */

import { ref } from 'vue';

interface Props {
  maxSize?: number; // 最大文件大小（MB）
}

const props = withDefaults(defineProps<Props>(), {
  maxSize: 2
});

const emit = defineEmits<{
  success: [url: string];
  error: [error: string];
}>();

/** 图片 URL */
const imageUrl = ref('');

/** 上传中 */
const uploading = ref(false);

/** 上传进度 */
const progress = ref(0);

/** 审核状态 */
const auditStatus = ref<'pending' | 'approved' | 'rejected' | null>(null);

/**
 * 选择图片
 */
const chooseImage = () => {
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success: (res) => {
      const tempFilePath = res.tempFilePaths[0];
      
      // 检查文件大小
      uni.getFileInfo({
        filePath: tempFilePath,
        success: (fileInfo) => {
          const sizeMB = fileInfo.size / 1024 / 1024;
          
          if (sizeMB > props.maxSize) {
            uni.showToast({
              title: `图片大小不能超过 ${props.maxSize}MB`,
              icon: 'none'
            });
            return;
          }
          
          // 压缩图片
          compressImage(tempFilePath);
        }
      });
    }
  });
};

/**
 * 压缩图片
 */
const compressImage = (filePath: string) => {
  uni.compressImage({
    src: filePath,
    quality: 80,
    success: (res) => {
      // 先显示本地图片
      imageUrl.value = res.tempFilePath;
      
      // 调用审核接口
      checkImage(res.tempFilePath);
    },
    fail: () => {
      uni.showToast({
        title: '图片压缩失败',
        icon: 'none'
      });
    }
  });
};

/**
 * 审核图片
 */
const checkImage = async (filePath: string) => {
  auditStatus.value = 'pending';
  
  try {
    // TODO: 调用后端审核接口
    // const result = await checkImageAPI(filePath);
    
    // 模拟审核
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // 审核通过，上传到 OSS
    auditStatus.value = 'approved';
    uploadToOSS(filePath);
  } catch (error) {
    auditStatus.value = 'rejected';
    uni.showToast({
      title: '图片审核未通过',
      icon: 'none'
    });
    emit('error', '图片审核未通过');
  }
};

/**
 * 上传到 OSS
 */
const uploadToOSS = (filePath: string) => {
  uploading.value = true;
  progress.value = 0;
  
  // TODO: 实际上传到 OSS
  // 这里模拟上传进度
  const timer = setInterval(() => {
    progress.value += 10;
    
    if (progress.value >= 100) {
      clearInterval(timer);
      uploading.value = false;
      
      // 模拟返回的 OSS URL
      const ossUrl = 'https://example.com/images/' + Date.now() + '.jpg';
      imageUrl.value = ossUrl;
      
      emit('success', ossUrl);
      
      uni.showToast({
        title: '上传成功',
        icon: 'success'
      });
    }
  }, 200);
};

/**
 * 预览图片
 */
const previewImage = () => {
  uni.previewImage({
    urls: [imageUrl.value],
    current: imageUrl.value
  });
};

/**
 * 删除图片
 */
const deleteImage = () => {
  uni.showModal({
    title: '提示',
    content: '确定要删除这张图片吗？',
    success: (res) => {
      if (res.confirm) {
        imageUrl.value = '';
        auditStatus.value = null;
        uploading.value = false;
        progress.value = 0;
      }
    }
  });
};
</script>

<style lang="scss" scoped>
.upload-image {
  width: 100%;
  
  &__area {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 400rpx;
    background-color: #f5f5f5;
    border: 2rpx dashed var(--border-color);
    border-radius: 16rpx;
    cursor: pointer;
    
    &:active {
      background-color: #eeeeee;
    }
  }
  
  &__icon {
    font-size: 80rpx;
    margin-bottom: 16rpx;
  }
  
  &__text {
    font-size: 28rpx;
    color: var(--text-color);
    margin-bottom: 8rpx;
  }
  
  &__hint {
    font-size: 24rpx;
    color: var(--text-secondary);
  }
  
  &__preview {
    position: relative;
    width: 100%;
    height: 400rpx;
    border-radius: 16rpx;
    overflow: hidden;
  }
  
  &__image {
    width: 100%;
    height: 100%;
  }
  
  &__delete {
    position: absolute;
    top: 16rpx;
    right: 16rpx;
    width: 48rpx;
    height: 48rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    background-color: rgba(0, 0, 0, 0.6);
    border-radius: 50%;
    
    &-icon {
      color: #ffffff;
      font-size: 32rpx;
    }
  }
  
  &__status {
    position: absolute;
    bottom: 16rpx;
    left: 16rpx;
    padding: 8rpx 16rpx;
    border-radius: 8rpx;
    font-size: 24rpx;
    color: #ffffff;
    
    &--pending {
      background-color: var(--warning-color);
    }
    
    &--approved {
      background-color: var(--success-color);
    }
    
    &--rejected {
      background-color: var(--error-color);
    }
  }
  
  &__progress {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 60rpx;
    background-color: rgba(0, 0, 0, 0.6);
    display: flex;
    align-items: center;
    justify-content: center;
    
    &-bar {
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      background-color: var(--primary-color);
      transition: width 0.3s;
    }
    
    &-text {
      position: relative;
      z-index: 1;
      color: #ffffff;
      font-size: 24rpx;
    }
  }
}
</style>


