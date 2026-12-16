/**
 * 文件路径: src/modules/platform/finance.service.ts
 * 功能: 平台财务服务
 */

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { QueryPlatformFinanceDto } from './dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class PlatformFinanceService {
  constructor(private prisma: PrismaService) {}

  /**
   * 获取财务记录列表
   */
  async findAll(query: QueryPlatformFinanceDto) {
    const { tenantId, type, direction, status, startDate, endDate, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;

    const where: Prisma.PlatformFinanceWhereInput = {};
    if (tenantId) where.tenantId = tenantId;
    if (type) where.type = type;
    if (direction) where.direction = direction;
    if (status !== undefined) where.status = status;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(endDate);
    }

    const [list, total] = await Promise.all([
      this.prisma.platformFinance.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.platformFinance.count({ where }),
    ]);

    // 查询关联商户信息
    const tenantIds = [...new Set(list.filter(l => l.tenantId).map(l => l.tenantId!))];
    const tenants = tenantIds.length > 0
      ? await this.prisma.tenant.findMany({
          where: { id: { in: tenantIds } },
          select: { id: true, name: true },
        })
      : [];
    const tenantMap = new Map(tenants.map(t => [t.id, t]));

    return {
      list: list.map(l => ({
        ...l,
        tenant: l.tenantId ? tenantMap.get(l.tenantId) : null,
      })),
      total,
      page,
      pageSize,
    };
  }

  /**
   * 获取财务统计
   */
  async getStats(startDate?: string, endDate?: string) {
    const where: Prisma.PlatformFinanceWhereInput = { status: 1 };
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(endDate);
    }

    // 收入统计
    const incomeStats = await this.prisma.platformFinance.groupBy({
      by: ['type'],
      where: { ...where, direction: 'in' },
      _sum: { amount: true },
      _count: true,
    });

    // 支出统计
    const expenseStats = await this.prisma.platformFinance.groupBy({
      by: ['type'],
      where: { ...where, direction: 'out' },
      _sum: { amount: true },
      _count: true,
    });

    // 总收入
    const totalIncome = await this.prisma.platformFinance.aggregate({
      where: { ...where, direction: 'in' },
      _sum: { amount: true },
    });

    // 总支出
    const totalExpense = await this.prisma.platformFinance.aggregate({
      where: { ...where, direction: 'out' },
      _sum: { amount: true },
    });

    return {
      totalIncome: Number(totalIncome._sum.amount || 0),
      totalExpense: Number(totalExpense._sum.amount || 0),
      netIncome: Number(totalIncome._sum.amount || 0) - Number(totalExpense._sum.amount || 0),
      incomeByType: incomeStats.map(s => ({
        type: s.type,
        amount: Number(s._sum.amount || 0),
        count: s._count,
      })),
      expenseByType: expenseStats.map(s => ({
        type: s.type,
        amount: Number(s._sum.amount || 0),
        count: s._count,
      })),
    };
  }

  /**
   * 获取月度统计
   */
  async getMonthlyStats(months = 12) {
    const result: { month: string; income: number; expense: number }[] = [];

    for (let i = months - 1; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const year = date.getFullYear();
      const month = date.getMonth();
      const startDate = new Date(year, month, 1);
      const endDate = new Date(year, month + 1, 1);

      const [income, expense] = await Promise.all([
        this.prisma.platformFinance.aggregate({
          _sum: { amount: true },
          where: {
            direction: 'in',
            status: 1,
            createdAt: { gte: startDate, lt: endDate },
          },
        }),
        this.prisma.platformFinance.aggregate({
          _sum: { amount: true },
          where: {
            direction: 'out',
            status: 1,
            createdAt: { gte: startDate, lt: endDate },
          },
        }),
      ]);

      result.push({
        month: `${year}-${String(month + 1).padStart(2, '0')}`,
        income: Number(income._sum.amount || 0),
        expense: Number(expense._sum.amount || 0),
      });
    }

    return result;
  }

  /**
   * 获取商户结算记录
   */
  async getTenantSettlements(tenantId?: number, page = 1, pageSize = 20) {
    const skip = (page - 1) * pageSize;
    const where: Prisma.PlatformFinanceWhereInput = {
      type: { in: ['commission', 'settlement'] },
    };
    if (tenantId) where.tenantId = tenantId;

    const [list, total] = await Promise.all([
      this.prisma.platformFinance.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.platformFinance.count({ where }),
    ]);

    const tenantIds = [...new Set(list.filter(l => l.tenantId).map(l => l.tenantId!))];
    const tenants = tenantIds.length > 0
      ? await this.prisma.tenant.findMany({
          where: { id: { in: tenantIds } },
          select: { id: true, name: true },
        })
      : [];
    const tenantMap = new Map(tenants.map(t => [t.id, t]));

    return {
      list: list.map(l => ({
        ...l,
        tenant: l.tenantId ? tenantMap.get(l.tenantId) : null,
      })),
      total,
      page,
      pageSize,
    };
  }

  /**
   * 创建财务记录
   */
  async createRecord(data: {
    tenantId?: number;
    type: string;
    amount: number;
    direction: 'in' | 'out';
    relatedId?: number;
    relatedType?: string;
    description?: string;
    processedBy?: number;
  }) {
    return this.prisma.platformFinance.create({
      data: {
        ...data,
        status: 1,
        processedAt: new Date(),
      },
    });
  }
}
