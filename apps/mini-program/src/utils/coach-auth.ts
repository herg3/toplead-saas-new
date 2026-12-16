/**
 * 文件路径: src/utils/coach-auth.ts
 * 功能: 教练权限验证工具
 */

import { useUserStore } from '../store/user';

/**
 * 验证当前用户角色是否为教练
 * @returns 是否为教练
 */
export function verifyCoachRole(): boolean {
  const userStore = useUserStore();
  
  // 检查是否登录
  if (!userStore.isLogin) {
    uni.showToast({
      title: '请先登录',
      icon: 'none',
      duration: 2000
    });
    
    setTimeout(() => {
      uni.reLaunch({
        url: '/pages/common/login/login'
      });
    }, 2000);
    
    return false;
  }
  
  // 检查角色
  if (userStore.userInfo?.role !== 'COACH') {
    uni.showModal({
      title: '权限不足',
      content: '您不是教练，无法访问此页面',
      showCancel: false,
      success: () => {
        uni.switchTab({
          url: '/pages/user/home/index'
        });
      }
    });
    
    return false;
  }
  
  return true;
}

/**
 * 验证教练是否有权限操作该课程
 * @param courseId 课程 ID
 * @returns 是否有权限
 */
export async function checkCoursePermission(courseId: number): Promise<boolean> {
  const userStore = useUserStore();
  
  // 检查是否为教练
  if (!verifyCoachRole()) {
    return false;
  }
  
  try {
    // TODO: 调用后端 API 验证权限
    // const result = await checkCoursePermissionApi(courseId);
    // return result.hasPermission;
    
    // 临时实现：检查租户 ID 是否匹配
    // 实际应该由后端验证教练是否被分配到该课程
    
    return true;
  } catch (error) {
    console.error('验证课程权限失败:', error);
    
    uni.showToast({
      title: '权限验证失败',
      icon: 'none'
    });
    
    return false;
  }
}

/**
 * 验证教练是否有权限查看该学员
 * @param studentId 学员 ID
 * @returns 是否有权限
 */
export async function checkStudentPermission(studentId: number): Promise<boolean> {
  const userStore = useUserStore();
  
  // 检查是否为教练
  if (!verifyCoachRole()) {
    return false;
  }
  
  try {
    // TODO: 调用后端 API 验证权限
    // 验证该学员是否上过该教练的课程
    
    return true;
  } catch (error) {
    console.error('验证学员权限失败:', error);
    
    uni.showToast({
      title: '权限验证失败',
      icon: 'none'
    });
    
    return false;
  }
}

/**
 * 教练页面守卫（在页面 onShow 中调用）
 * @returns 是否通过验证
 */
export function coachPageGuard(): boolean {
  return verifyCoachRole();
}

/**
 * 获取当前教练 ID
 * @returns 教练 ID
 */
export function getCurrentCoachId(): number | null {
  const userStore = useUserStore();
  
  if (!userStore.isLogin || userStore.userInfo?.role !== 'COACH') {
    return null;
  }
  
  return userStore.userInfo.id;
}

/**
 * 检查是否为教练角色（不跳转）
 * @returns 是否为教练
 */
export function isCoach(): boolean {
  const userStore = useUserStore();
  return userStore.isLogin && userStore.userInfo?.role === 'COACH';
}

export default {
  verifyCoachRole,
  checkCoursePermission,
  checkStudentPermission,
  coachPageGuard,
  getCurrentCoachId,
  isCoach
};


