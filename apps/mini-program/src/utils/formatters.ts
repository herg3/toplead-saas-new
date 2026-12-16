/**
 * 文件路径: src/utils/formatters.ts
 * 功能: 数据格式化工具
 */

/**
 * 格式化日期
 * @param date 日期字符串或时间戳
 * @param format 格式，默认 YYYY-MM-DD
 */
export function formatDate(date: string | number | Date, format: string = 'YYYY-MM-DD'): string {
  const d = new Date(date);
  
  if (isNaN(d.getTime())) {
    return '';
  }

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hour = String(d.getHours()).padStart(2, '0');
  const minute = String(d.getMinutes()).padStart(2, '0');
  const second = String(d.getSeconds()).padStart(2, '0');

  return format
    .replace('YYYY', String(year))
    .replace('MM', month)
    .replace('DD', day)
    .replace('HH', hour)
    .replace('mm', minute)
    .replace('ss', second);
}

/**
 * 格式化时间
 * @param time 时间字符串或时间戳
 * @param format 格式，默认 HH:mm
 */
export function formatTime(time: string | number | Date, format: string = 'HH:mm'): string {
  return formatDate(time, format);
}

/**
 * 格式化日期时间
 */
export function formatDateTime(datetime: string | number | Date): string {
  return formatDate(datetime, 'YYYY-MM-DD HH:mm');
}

/**
 * 格式化价格
 * @param price 价格（分）
 * @param showSymbol 是否显示货币符号
 */
export function formatPrice(price: number, showSymbol: boolean = true): string {
  const yuan = (price / 100).toFixed(2);
  return showSymbol ? `¥${yuan}` : yuan;
}

/**
 * 格式化手机号
 * 隐藏中间 4 位
 */
export function formatPhone(phone: string): string {
  if (!phone || phone.length !== 11) {
    return phone;
  }
  return phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2');
}

/**
 * 格式化相对时间
 * 刚刚、5分钟前、1小时前、昨天、3天前
 */
export function formatRelativeTime(time: string | number | Date): string {
  const now = Date.now();
  const target = new Date(time).getTime();
  const diff = now - target;

  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diff < minute) {
    return '刚刚';
  } else if (diff < hour) {
    return `${Math.floor(diff / minute)}分钟前`;
  } else if (diff < day) {
    return `${Math.floor(diff / hour)}小时前`;
  } else if (diff < 2 * day) {
    return '昨天';
  } else if (diff < 7 * day) {
    return `${Math.floor(diff / day)}天前`;
  } else {
    return formatDate(time);
  }
}

/**
 * 格式化文件大小
 */
export function formatFileSize(size: number): string {
  if (size < 1024) {
    return `${size}B`;
  } else if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(2)}KB`;
  } else if (size < 1024 * 1024 * 1024) {
    return `${(size / 1024 / 1024).toFixed(2)}MB`;
  } else {
    return `${(size / 1024 / 1024 / 1024).toFixed(2)}GB`;
  }
}

/**
 * 格式化数字（千分位）
 */
export function formatNumber(num: number): string {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export default {
  formatDate,
  formatTime,
  formatDateTime,
  formatPrice,
  formatPhone,
  formatRelativeTime,
  formatFileSize,
  formatNumber
};


