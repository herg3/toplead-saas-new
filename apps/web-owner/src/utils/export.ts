import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'

interface ExportColumn {
  key: string
  title: string
  formatter?: (value: any, row: any) => string
}

/**
 * 导出数据为 Excel 文件
 */
export function exportToExcel(
  data: any[],
  columns: ExportColumn[],
  filename: string = 'export'
): void {
  // 构建表头
  const headers = columns.map((col) => col.title)
  
  // 构建数据行
  const rows = data.map((item) => {
    return columns.map((col) => {
      const value = item[col.key]
      if (col.formatter) {
        return col.formatter(value, item)
      }
      return value ?? ''
    })
  })
  
  // 合并表头和数据
  const sheetData = [headers, ...rows]
  
  // 创建工作表
  const ws = XLSX.utils.aoa_to_sheet(sheetData)
  
  // 设置列宽
  const colWidths = columns.map((col) => ({
    wch: Math.max(col.title.length * 2, 12),
  }))
  ws['!cols'] = colWidths
  
  // 创建工作簿
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1')
  
  // 生成文件并下载
  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
  const blob = new Blob([wbout], { type: 'application/octet-stream' })
  saveAs(blob, `${filename}.xlsx`)
}

/**
 * 导出会员列表
 */
export function exportMembers(data: any[]): void {
  const columns: ExportColumn[] = [
    { key: 'nickname', title: '会员姓名' },
    { key: 'phone', title: '手机号' },
    { key: 'memberCardName', title: '会员卡类型' },
    { key: 'remainingTimes', title: '剩余次数' },
    { key: 'endDate', title: '到期日期' },
    { key: 'status', title: '状态', formatter: (v) => v === 'ACTIVE' ? '正常' : '停用' },
    { key: 'coachName', title: '专属教练' },
    { key: 'createdAt', title: '注册时间' },
  ]
  
  exportToExcel(data, columns, `会员列表_${new Date().toLocaleDateString()}`)
}

/**
 * 导出订单列表
 */
export function exportOrders(data: any[]): void {
  const columns: ExportColumn[] = [
    { key: 'orderNo', title: '订单号' },
    { key: 'memberName', title: '会员姓名' },
    { key: 'memberPhone', title: '手机号' },
    { key: 'productName', title: '商品名称' },
    { key: 'amount', title: '金额', formatter: (v) => `¥${v?.toFixed(2) || '0.00'}` },
    { key: 'paymentMethod', title: '支付方式', formatter: (v) => {
      const map: Record<string, string> = {
        WECHAT: '微信支付',
        ALIPAY: '支付宝',
        CASH: '现金',
        TRANSFER: '转账',
      }
      return map[v] || v
    }},
    { key: 'status', title: '状态', formatter: (v) => {
      const map: Record<string, string> = {
        PENDING: '待支付',
        PAID: '已支付',
        REFUNDED: '已退款',
        CANCELLED: '已取消',
      }
      return map[v] || v
    }},
    { key: 'paidAt', title: '支付时间' },
    { key: 'createdAt', title: '创建时间' },
  ]
  
  exportToExcel(data, columns, `订单列表_${new Date().toLocaleDateString()}`)
}
