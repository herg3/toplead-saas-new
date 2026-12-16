/**
 * 文件路径: src/services/upload.service.ts
 * 功能: 文件上传服务
 */

import { getApiOrigin } from './api'

/**
 * 上传图片
 * @param filePath 本地文件路径
 * @returns 上传后的图片 URL
 */
export const uploadImage = async (filePath: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: '/api/upload/image', // 替换为实际的上传接口
      filePath,
      name: 'file',
      header: {
        'Authorization': `Bearer ${uni.getStorageSync('token')}`
      },
      success: (res) => {
        if (res.statusCode === 200) {
          try {
            const data = JSON.parse(res.data);
            if (data.code === 0) {
              resolve(data.data.url);
            } else {
              reject(new Error(data.message || '上传失败'));
            }
          } catch (error) {
            reject(new Error('解析响应失败'));
          }
        } else {
          reject(new Error(`上传失败: ${res.statusCode}`));
        }
      },
      fail: (error) => {
        console.error('上传图片失败:', error);
        reject(new Error(error.errMsg || '上传失败'));
      }
    });
  });
};

export const uploadTrainingImage = async (filePath: string): Promise<string> => {
  const origin = getApiOrigin()
  const tenantId = String(uni.getStorageSync('tenantId') || '')
  const token = String(uni.getStorageSync('token') || '')

  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: `${origin}/api/upload/training-image`,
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
          const data = JSON.parse(res.data || '{}')
          const url = data?.url || data?.data?.url
          if (res.statusCode >= 200 && res.statusCode < 300 && url) {
            resolve(url)
            return
          }
          reject(new Error(data?.message || '上传失败'))
        } catch (error) {
          reject(new Error('解析响应失败'))
        }
      },
      fail: (error) => {
        console.error('上传训练图片失败:', error)
        reject(new Error(error.errMsg || '上传失败'))
      },
    })
  })
}

/**
 * 上传视频
 * @param filePath 本地文件路径
 * @returns 上传后的视频 URL
 */
export const uploadVideo = async (filePath: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: '/api/upload/video', // 替换为实际的上传接口
      filePath,
      name: 'file',
      header: {
        'Authorization': `Bearer ${uni.getStorageSync('token')}`
      },
      success: (res) => {
        if (res.statusCode === 200) {
          try {
            const data = JSON.parse(res.data);
            if (data.code === 0) {
              resolve(data.data.url);
            } else {
              reject(new Error(data.message || '上传失败'));
            }
          } catch (error) {
            reject(new Error('解析响应失败'));
          }
        } else {
          reject(new Error(`上传失败: ${res.statusCode}`));
        }
      },
      fail: (error) => {
        console.error('上传视频失败:', error);
        reject(new Error(error.errMsg || '上传失败'));
      }
    });
  });
};

/**
 * 上传文件
 * @param filePath 本地文件路径
 * @returns 上传后的文件 URL
 */
export const uploadFile = async (filePath: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: '/api/upload/file', // 替换为实际的上传接口
      filePath,
      name: 'file',
      header: {
        'Authorization': `Bearer ${uni.getStorageSync('token')}`
      },
      success: (res) => {
        if (res.statusCode === 200) {
          try {
            const data = JSON.parse(res.data);
            if (data.code === 0) {
              resolve(data.data.url);
            } else {
              reject(new Error(data.message || '上传失败'));
            }
          } catch (error) {
            reject(new Error('解析响应失败'));
          }
        } else {
          reject(new Error(`上传失败: ${res.statusCode}`));
        }
      },
      fail: (error) => {
        console.error('上传文件失败:', error);
        reject(new Error(error.errMsg || '上传失败'));
      }
    });
  });
};

