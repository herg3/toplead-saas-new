/**
 * 文件路径: src/services/verification-service.ts
 * 功能: 核销逻辑封装
 */

import { verifyCode } from './coach-service';
import type { VerifyResult, VerifyHistory } from '../types/coach';

/**
 * 核销历史缓存 Key
 */
const VERIFY_HISTORY_KEY = 'verify_history';

/**
 * 核销缓存 Key 前缀
 */
const VERIFY_CACHE_PREFIX = 'verify_cache_';

/**
 * 核销缓存过期时间（24 小时）
 */
const VERIFY_CACHE_EXPIRE = 24 * 60 * 60 * 1000;

/**
 * 扫码并核销
 * @returns 核销结果
 */
export async function scanAndVerify(): Promise<VerifyResult> {
  return new Promise((resolve, reject) => {
    // 调用扫码 API
    uni.scanCode({
      scanType: ['qrCode', 'barCode'],
      success: async (res) => {
        const code = res.result;
        
        // 验证核销码格式
        if (!isValidVerifyCode(code)) {
          uni.showToast({
            title: '核销码格式不正确',
            icon: 'none'
          });
          reject(new Error('核销码格式不正确'));
          return;
        }
        
        // 检查是否已核销（防重复）
        if (isCodeVerified(code)) {
          uni.showModal({
            title: '提示',
            content: '该核销码已在本地记录中，可能已核销过。是否继续？',
            success: async (modalRes) => {
              if (modalRes.confirm) {
                await performVerify(code, resolve, reject);
              } else {
                reject(new Error('用户取消核销'));
              }
            }
          });
          return;
        }
        
        // 执行核销
        await performVerify(code, resolve, reject);
      },
      fail: (err) => {
        console.error('扫码失败:', err);
        
        if (err.errMsg.includes('cancel')) {
          reject(new Error('用户取消扫码'));
        } else {
          uni.showToast({
            title: '扫码失败，请重试',
            icon: 'none'
          });
          reject(err);
        }
      }
    });
  });
}

/**
 * 执行核销操作
 * @param code 核销码
 * @param resolve Promise resolve
 * @param reject Promise reject
 */
async function performVerify(
  code: string,
  resolve: (value: VerifyResult) => void,
  reject: (reason: any) => void
): Promise<void> {
  // 显示加载
  uni.showLoading({
    title: '核销中...',
    mask: true
  });
  
  try {
    // 调用核销 API
    const result = await verifyCode(code);
    
    uni.hideLoading();
    
    if (result.success) {
      // 保存到本地缓存
      saveVerifyCache(code);
      
      // 保存到历史记录
      saveVerifyHistory({
        code,
        verifiedAt: new Date().toISOString(),
        courseName: result.bookingInfo?.courseName || '',
        studentName: result.bookingInfo?.studentName || ''
      });
      
      // 显示核销成功
      uni.showToast({
        title: '核销成功',
        icon: 'success',
        duration: 2000
      });
      
      // 发送通知给会员（可选）
      sendNotificationToMember(result);
      
      resolve(result);
    } else {
      throw new Error(result.message || '核销失败');
    }
  } catch (error: any) {
    uni.hideLoading();
    
    console.error('核销失败:', error);
    
    uni.showModal({
      title: '核销失败',
      content: error.message || '核销失败，请重试',
      showCancel: false
    });
    
    reject(error);
  }
}

/**
 * 验证核销码格式
 * @param code 核销码
 * @returns 是否有效
 */
function isValidVerifyCode(code: string): boolean {
  // 核销码格式：VF + 6位大写字母数字
  // 例如：VF1A2B3C
  const regex = /^VF[A-Z0-9]{6}$/;
  return regex.test(code);
}

/**
 * 检查核销码是否已核销
 * @param code 核销码
 * @returns 是否已核销
 */
function isCodeVerified(code: string): boolean {
  try {
    const cacheKey = VERIFY_CACHE_PREFIX + code;
    const cache = uni.getStorageSync(cacheKey);
    
    if (!cache) {
      return false;
    }
    
    const cacheData = JSON.parse(cache);
    const now = Date.now();
    
    // 检查是否过期
    if (now - cacheData.timestamp > VERIFY_CACHE_EXPIRE) {
      // 过期则删除
      uni.removeStorageSync(cacheKey);
      return false;
    }
    
    return true;
  } catch (error) {
    console.error('检查核销缓存失败:', error);
    return false;
  }
}

/**
 * 保存核销缓存
 * @param code 核销码
 */
function saveVerifyCache(code: string): void {
  try {
    const cacheKey = VERIFY_CACHE_PREFIX + code;
    const cacheData = {
      code,
      timestamp: Date.now()
    };
    
    uni.setStorageSync(cacheKey, JSON.stringify(cacheData));
  } catch (error) {
    console.error('保存核销缓存失败:', error);
  }
}

/**
 * 保存核销历史记录
 * @param history 历史记录
 */
function saveVerifyHistory(history: VerifyHistory): void {
  try {
    // 获取现有历史记录
    const historyList = getVerifyHistory();
    
    // 添加新记录到开头
    historyList.unshift(history);
    
    // 只保留最近 100 条
    const limitedList = historyList.slice(0, 100);
    
    // 保存
    uni.setStorageSync(VERIFY_HISTORY_KEY, JSON.stringify(limitedList));
  } catch (error) {
    console.error('保存核销历史失败:', error);
  }
}

/**
 * 获取核销历史记录
 * @returns 历史记录列表
 */
export function getVerifyHistory(): VerifyHistory[] {
  try {
    const history = uni.getStorageSync(VERIFY_HISTORY_KEY);
    
    if (!history) {
      return [];
    }
    
    return JSON.parse(history);
  } catch (error) {
    console.error('获取核销历史失败:', error);
    return [];
  }
}

/**
 * 清除核销缓存
 */
export function clearVerifyCache(): void {
  try {
    // 获取所有存储的 key
    const info = uni.getStorageInfoSync();
    const keys = info.keys;
    
    // 删除所有核销缓存
    keys.forEach(key => {
      if (key.startsWith(VERIFY_CACHE_PREFIX)) {
        uni.removeStorageSync(key);
      }
    });
    
    // 清除历史记录
    uni.removeStorageSync(VERIFY_HISTORY_KEY);
    
    uni.showToast({
      title: '缓存已清除',
      icon: 'success'
    });
  } catch (error) {
    console.error('清除核销缓存失败:', error);
    uni.showToast({
      title: '清除失败',
      icon: 'none'
    });
  }
}

/**
 * 发送通知给会员（可选功能）
 * @param result 核销结果
 */
function sendNotificationToMember(result: VerifyResult): void {
  // TODO: 调用后端 API 发送通知
  // 可以通过模板消息、短信等方式通知会员签到成功
  console.log('发送通知给会员:', result.bookingInfo?.studentName);
}

/**
 * 手动输入核销码进行核销
 * @param code 核销码
 * @returns 核销结果
 */
export async function verifyByCode(code: string): Promise<VerifyResult> {
  // 验证核销码格式
  if (!isValidVerifyCode(code)) {
    throw new Error('核销码格式不正确');
  }
  
  // 检查是否已核销
  if (isCodeVerified(code)) {
    const confirm = await new Promise<boolean>((resolve) => {
      uni.showModal({
        title: '提示',
        content: '该核销码已在本地记录中，可能已核销过。是否继续？',
        success: (res) => {
          resolve(res.confirm);
        }
      });
    });
    
    if (!confirm) {
      throw new Error('用户取消核销');
    }
  }
  
  // 显示加载
  uni.showLoading({
    title: '核销中...',
    mask: true
  });
  
  try {
    // 调用核销 API
    const result = await verifyCode(code);
    
    uni.hideLoading();
    
    if (result.success) {
      // 保存到本地缓存
      saveVerifyCache(code);
      
      // 保存到历史记录
      saveVerifyHistory({
        code,
        verifiedAt: new Date().toISOString(),
        courseName: result.bookingInfo?.courseName || '',
        studentName: result.bookingInfo?.studentName || ''
      });
      
      // 显示核销成功
      uni.showToast({
        title: '核销成功',
        icon: 'success',
        duration: 2000
      });
      
      // 发送通知给会员
      sendNotificationToMember(result);
      
      return result;
    } else {
      throw new Error(result.message || '核销失败');
    }
  } catch (error: any) {
    uni.hideLoading();
    
    console.error('核销失败:', error);
    
    uni.showModal({
      title: '核销失败',
      content: error.message || '核销失败，请重试',
      showCancel: false
    });
    
    throw error;
  }
}

export default {
  scanAndVerify,
  verifyByCode,
  getVerifyHistory,
  clearVerifyCache
};


