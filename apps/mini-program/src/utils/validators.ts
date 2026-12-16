/**
 * 文件路径: src/utils/validators.ts
 * 功能: 数据验证工具
 */

/**
 * 验证手机号
 */
export function validatePhone(phone: string): boolean {
  const reg = /^1[3-9]\d{9}$/;
  return reg.test(phone);
}

/**
 * 验证验证码
 */
export function validateCode(code: string): boolean {
  const reg = /^\d{6}$/;
  return reg.test(code);
}

/**
 * 验证密码强度
 * 至少 6 位，包含字母和数字
 */
export function validatePassword(password: string): boolean {
  if (password.length < 6) {
    return false;
  }
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  return hasLetter && hasNumber;
}

/**
 * 验证邮箱
 */
export function validateEmail(email: string): boolean {
  const reg = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return reg.test(email);
}

/**
 * 验证身份证号
 */
export function validateIdCard(idCard: string): boolean {
  const reg = /^[1-9]\d{5}(18|19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{3}[\dXx]$/;
  return reg.test(idCard);
}

export default {
  validatePhone,
  validateCode,
  validatePassword,
  validateEmail,
  validateIdCard
};


