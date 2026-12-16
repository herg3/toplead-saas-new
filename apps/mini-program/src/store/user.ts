/**
 * 文件路径: src/store/user.ts
 * 功能: 用户状态管理
 */

import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { User } from '../types';

export const useUserStore = defineStore('user', () => {
  // ========== 状态 ==========
  
  /** 用户信息 */
  const userInfo = ref<User | null>(null);
  
  /** 访问令牌 */
  const token = ref<string>('');
  
  /** 刷新令牌 */
  const refreshToken = ref<string>('');
  
  /** 租户 ID */
  const tenantId = ref<number>(0);
  
  /** 用户角色 */
  const role = ref<string>('');
  
  // ========== 计算属性 ==========
  
  /** 是否已登录 */
  const isLogin = computed(() => !!token.value && !!userInfo.value);
  
  /** 是否是会员 */
  const isMember = computed(() => role.value === 'USER');
  
  /** 是否是教练 */
  const isCoach = computed(() => role.value === 'COACH');
  
  /** 是否是老板 */
  const isOwner = computed(() => role.value === 'OWNER');
  
  // ========== 方法 ==========
  
  /**
   * 登录
   */
  const login = (accessToken: string, refresh: string, user: User) => {
    const storedTenantId = Number(uni.getStorageSync('tenantId') || 0);
    const nextTenantId = Number(user.tenantId || storedTenantId || 0);
    const nextUser = nextTenantId ? { ...user, tenantId: nextTenantId } : user;

    token.value = accessToken;
    refreshToken.value = refresh;
    userInfo.value = nextUser;
    tenantId.value = nextTenantId;
    role.value = user.role;
    
    // 持久化到本地存储
    uni.setStorageSync('token', accessToken);
    uni.setStorageSync('refreshToken', refresh);
    uni.setStorageSync('userInfo', nextUser);
    if (nextTenantId) {
      uni.setStorageSync('tenantId', String(nextTenantId));
    }
  };
  
  /**
   * 退出登录
   */
  const logout = () => {
    token.value = '';
    refreshToken.value = '';
    userInfo.value = null;
    tenantId.value = 0;
    role.value = '';
    
    // 清除本地存储
    uni.removeStorageSync('token');
    uni.removeStorageSync('refreshToken');
    uni.removeStorageSync('userInfo');
    uni.removeStorageSync('tenantId');
    
    // 跳转到登录页
    uni.reLaunch({
      url: '/pages/common/login/login'
    });
  };
  
  /**
   * 更新用户信息
   */
  const updateInfo = (updates: Partial<User>) => {
    if (userInfo.value) {
      userInfo.value = {
        ...userInfo.value,
        ...updates
      };
      uni.setStorageSync('userInfo', userInfo.value);
    }
  };
  
  /**
   * 检查登录状态
   */
  const checkAuth = (): boolean => {
    if (!isLogin.value) {
      uni.showToast({
        title: '请先登录',
        icon: 'none',
        duration: 2000
      });
      
      setTimeout(() => {
        uni.navigateTo({
          url: '/pages/common/login/login'
        });
      }, 2000);
      
      return false;
    }
    return true;
  };
  
  /**
   * 从本地存储恢复状态
   */
  const restoreFromStorage = () => {
    try {
      const storedToken = uni.getStorageSync('token');
      const storedRefreshToken = uni.getStorageSync('refreshToken');
      const storedUserInfo = uni.getStorageSync('userInfo');
      const storedTenantId = uni.getStorageSync('tenantId');
      
      if (storedToken) {
        token.value = storedToken;
      }
      
      if (storedRefreshToken) {
        refreshToken.value = storedRefreshToken;
      }
      
      if (storedUserInfo) {
        userInfo.value = storedUserInfo;
        role.value = storedUserInfo.role;
      }
      
      if (storedTenantId) {
        tenantId.value = Number(storedTenantId || 0);
      }
    } catch (error) {
      console.error('恢复用户状态失败:', error);
    }
  };
  
  // ========== 初始化 ==========
  
  // 从本地存储恢复状态
  restoreFromStorage();
  
  // ========== 返回 ==========
  
  return {
    // 状态
    userInfo,
    token,
    refreshToken,
    tenantId,
    role,
    isLogin,
    isMember,
    isCoach,
    isOwner,
    
    // 方法
    login,
    logout,
    updateInfo,
    checkAuth,
    restoreFromStorage
  };
});


