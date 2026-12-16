/**
 * 文件路径: src/utils/request.ts
 * 功能: 网络请求封装
 */

import type { Response } from '../types';
import { getApiBaseUrl } from '../services/api';

/**
 * 请求配置
 */
interface RequestConfig {
  url: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  data?: any;
  header?: Record<string, string>;
  showLoading?: boolean;
  loadingText?: string;
  showError?: boolean;
  retry?: boolean;
}

/**
 * 请求重试次数
 */
const MAX_RETRY = 1;

/**
 * 获取 Token
 */
function getToken(): string {
  return uni.getStorageSync('token') || '';
}

/**
 * 获取租户 ID
 */
function getTenantId(): string {
  return uni.getStorageSync('tenantId') || '';
}

/**
 * 跳转登录页
 */
function redirectToLogin() {
  uni.removeStorageSync('token');
  uni.removeStorageSync('refreshToken');
  uni.removeStorageSync('userInfo');
  
  uni.reLaunch({
    url: '/pages/common/login/login'
  });
}

/**
 * 网络请求封装
 */
export function request<T = any>(config: RequestConfig): Promise<T> {
  const {
    url,
    method = 'GET',
    data,
    header = {},
    showLoading = true,
    loadingText = '加载中...',
    showError = true,
    retry = true
  } = config;

  return new Promise((resolve, reject) => {
    // 显示 loading
    if (showLoading) {
      uni.showLoading({
        title: loadingText,
        mask: true
      });
    }

    // 发起请求
    const requestTask = uni.request({
      url: `${getApiBaseUrl()}${url}`,
      method,
      data,
      header: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getToken()}`,
        'X-Tenant-Id': getTenantId(),
        ...header
      },
      success: (res: any) => {
        // 隐藏 loading
        if (showLoading) {
          uni.hideLoading();
        }

        const statusCode = res.statusCode || 200;
        const body = res.data;

        // HTTP 401
        if (statusCode === 401) {
          if (showError) {
            uni.showToast({ title: '登录已过期，请重新登录', icon: 'none', duration: 2000 });
          }
          setTimeout(() => { redirectToLogin(); }, 2000);
          reject(new Error(body?.message || '未登录'));
          return;
        }

        // HTTP 403
        if (statusCode === 403) {
          if (showError) {
            uni.showToast({ title: '权限不足', icon: 'none', duration: 2000 });
          }
          reject(new Error(body?.message || '权限不足'));
          return;
        }

        // HTTP 非 2xx
        if (statusCode < 200 || statusCode >= 300) {
          const msg = body?.message || `请求失败 (${statusCode})`;
          if (showError) {
            uni.showToast({ title: msg, icon: 'none', duration: 2000 });
          }
          reject(new Error(msg));
          return;
        }

        // 后端包装格式: { code: 200, data: ... }
        if (body && typeof body === 'object' && 'code' in body && body.code !== undefined) {
          if (body.code === 200 || body.code === 0) {
            resolve(body.data);
            return;
          }
          // 业务错误码 401/403
          if (body.code === 401) {
            if (showError) {
              uni.showToast({ title: '登录已过期，请重新登录', icon: 'none', duration: 2000 });
            }
            setTimeout(() => { redirectToLogin(); }, 2000);
            reject(new Error(body.message));
            return;
          }
          if (body.code === 403) {
            if (showError) {
              uni.showToast({ title: '权限不足', icon: 'none', duration: 2000 });
            }
            reject(new Error(body.message));
            return;
          }
          // 其他业务错误
          if (showError) {
            uni.showToast({ title: body.message || '请求失败', icon: 'none', duration: 2000 });
          }
          reject(new Error(body.message));
          return;
        }

        // 后端直接返回数据（数组或对象，无包装）
        resolve(body as T);
      },
      fail: (err: any) => {
        // 隐藏 loading
        if (showLoading) {
          uni.hideLoading();
        }

        console.error('请求失败:', err);

        // 网络错误重试
        if (retry && MAX_RETRY > 0) {
          console.log('网络错误，正在重试...');
          return request<T>({ ...config, retry: false })
            .then(resolve)
            .catch(reject);
        }

        // 显示错误提示
        if (showError) {
          uni.showToast({
            title: '网络请求失败，请检查网络连接',
            icon: 'none',
            duration: 2000
          });
        }

        reject(err);
      }
    });
  });
}

/**
 * GET 请求
 */
export function get<T = any>(url: string, params?: any, config?: Partial<RequestConfig>): Promise<T> {
  // 将参数拼接到 URL
  if (params) {
    const query = Object.keys(params)
      .filter(key => params[key] !== undefined && params[key] !== null)
      .map(key => `${key}=${encodeURIComponent(params[key])}`)
      .join('&');
    
    if (query) {
      url += (url.includes('?') ? '&' : '?') + query;
    }
  }

  return request<T>({
    url,
    method: 'GET',
    ...config
  });
}

/**
 * POST 请求
 */
export function post<T = any>(url: string, data?: any, config?: Partial<RequestConfig>): Promise<T> {
  return request<T>({
    url,
    method: 'POST',
    data,
    ...config
  });
}

/**
 * PUT 请求
 */
export function put<T = any>(url: string, data?: any, config?: Partial<RequestConfig>): Promise<T> {
  return request<T>({
    url,
    method: 'PUT',
    data,
    ...config
  });
}

/**
 * DELETE 请求
 */
export function del<T = any>(url: string, config?: Partial<RequestConfig>): Promise<T> {
  return request<T>({
    url,
    method: 'DELETE',
    ...config
  });
}

export default {
  request,
  get,
  post,
  put,
  del
};


