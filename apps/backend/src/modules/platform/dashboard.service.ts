/**
 * 文件路径: src/modules/platform/dashboard.service.ts
 * 功能: 平台概览服务
 */

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class PlatformDashboardService {
  constructor(private prisma: PrismaService) {}

  /**
   * 获取平台概览数据
   */
  async getOverview() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    const [
      totalTenants,
      activeTenants,
      totalUsers,
      totalRevenue,
      monthlyRevenue,
      pendingAudits,
      pendingApplications,
      newTenantsThisMonth,
      newUsersThisMonth,
      recentTenants,
    ] = await Promise.all([
      // 总商户数
      this.prisma.tenant.count(),
      // 活跃商户数(30天内有预约)
      this.prisma.tenant.count({
        where: {
          status: 1,
          bookings: { some: { createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } } },
        },
      }),
      // 总用户数
      this.prisma.user.count(),
      // 总收入(平台财务收入)
      this.prisma.platformFinance.aggregate({
        _sum: { amount: true },
        where: { direction: 'in' },
      }),
      // 本月订阅收入
      this.prisma.platformFinance.aggregate({
        _sum: { amount: true },
        where: {
          type: 'subscription',
          direction: 'in',
          createdAt: { gte: thisMonth },
        },
      }),
      // 待审核主题数
      this.prisma.themeAudit.count({ where: { status: 'PENDING' } }),
      // 待审核入驻申请
      this.prisma.tenantApplication.count({ where: { status: 0 } }),
      // 本月新增商户
      this.prisma.tenant.count({ where: { createdAt: { gte: thisMonth } } }),
      // 本月新增用户
      this.prisma.user.count({ where: { createdAt: { gte: thisMonth } } }),
      // 最近入驻商户
      this.prisma.tenant.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          phone: true,
          status: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      totalTenants,
      activeTenants,
      totalUsers,
      totalRevenue: Number(totalRevenue._sum.amount || 0),
      monthlyRevenue: Number(monthlyRevenue._sum.amount || 0),
      pendingAudits,
      pendingApplications,
      newTenantsThisMonth,
      newUsersThisMonth,
      recentTenants,
    };
  }

  /**
   * 获取商户增长趋势(近30天)
   */
  async getTenantGrowthTrend() {
    const days = 30;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    startDate.setHours(0, 0, 0, 0);

    const tenants = await this.prisma.tenant.findMany({
      where: { createdAt: { gte: startDate } },
      select: { createdAt: true },
    });

    // 按天统计
    const trend: { date: string; count: number }[] = [];
    for (let i = 0; i < days; i++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + i);
      const dateStr = date.toISOString().slice(0, 10);
      const count = tenants.filter(t => t.createdAt.toISOString().slice(0, 10) === dateStr).length;
      trend.push({ date: dateStr, count });
    }

    return trend;
  }

  /**
   * 获取收入统计(近12个月)
   */
  async getRevenueStats() {
    const months = 12;
    const result: { month: string; subscription: number; commission: number }[] = [];

    for (let i = months - 1; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const year = date.getFullYear();
      const month = date.getMonth();
      const startDate = new Date(year, month, 1);
      const endDate = new Date(year, month + 1, 1);

      const [subscriptionRevenue, commissionRevenue] = await Promise.all([
        this.prisma.platformFinance.aggregate({
          _sum: { amount: true },
          where: {
            type: 'subscription',
            direction: 'in',
            createdAt: { gte: startDate, lt: endDate },
          },
        }),
        this.prisma.platformFinance.aggregate({
          _sum: { amount: true },
          where: {
            type: 'commission',
            direction: 'in',
            createdAt: { gte: startDate, lt: endDate },
          },
        }),
      ]);

      result.push({
        month: `${year}-${String(month + 1).padStart(2, '0')}`,
        subscription: Number(subscriptionRevenue._sum.amount || 0),
        commission: Number(commissionRevenue._sum.amount || 0),
      });
    }

    return result;
  }

  /**
   * 获取待办事项
   */
  async getPendingTasks() {
    const [themeAudits, applications, expiringTenants] = await Promise.all([
      // 待审核主题
      this.prisma.themeAudit.findMany({
        where: { status: 'PENDING' },
        take: 5,
        orderBy: { createdAt: 'asc' },
      }),
      // 待审核入驻
      this.prisma.tenantApplication.findMany({
        where: { status: 0 },
        take: 5,
        orderBy: { createdAt: 'asc' },
      }),
      // 即将到期商户
      this.prisma.tenant.findMany({
        where: {
          status: 1,
          expiredAt: { lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
        },
        take: 5,
        orderBy: { expiredAt: 'asc' },
      }),
    ]);

    // 获取主题审核的商户名
    const tenantIds = themeAudits.map(a => a.tenantId);
    const tenants = await this.prisma.tenant.findMany({
      where: { id: { in: tenantIds } },
      select: { id: true, name: true },
    });
    const tenantMap = new Map(tenants.map(t => [t.id, t.name]));

    return {
      themeAudits: themeAudits.map(a => ({
        id: a.id,
        tenantName: tenantMap.get(a.tenantId),
        changeType: a.changeType,
        createdAt: a.createdAt,
      })),
      applications: applications.map(a => ({
        id: a.id,
        name: a.name,
        contactName: a.contactName,
        contactPhone: a.contactPhone,
        createdAt: a.createdAt,
      })),
      expiringTenants: expiringTenants.map(t => ({
        id: t.id,
        name: t.name,
        expiredAt: t.expiredAt,
      })),
    };
  }

  /**
   * 获取商户排行榜
   */
  async getTenantRanking(type: 'booking' | 'revenue' | 'user' = 'booking', limit = 10) {
    if (type === 'booking') {
      // 按预约数排行
      const stats = await this.prisma.booking.groupBy({
        by: ['tenantId'],
        _count: true,
        orderBy: { _count: { tenantId: 'desc' } },
        take: limit,
      });

      const tenants = await this.prisma.tenant.findMany({
        where: { id: { in: stats.map(s => s.tenantId) } },
        select: { id: true, name: true, logo: true },
      });
      const tenantMap = new Map(tenants.map(t => [t.id, t]));

      return stats.map((s, i) => ({
        rank: i + 1,
        tenant: tenantMap.get(s.tenantId),
        count: s._count,
      }));
    } else if (type === 'user') {
      // 按用户数排行
      const stats = await this.prisma.tenantUser.groupBy({
        by: ['tenantId'],
        _count: true,
        orderBy: { _count: { tenantId: 'desc' } },
        take: limit,
      });

      const tenants = await this.prisma.tenant.findMany({
        where: { id: { in: stats.map(s => s.tenantId) } },
        select: { id: true, name: true, logo: true },
      });
      const tenantMap = new Map(tenants.map(t => [t.id, t]));

      return stats.map((s, i) => ({
        rank: i + 1,
        tenant: tenantMap.get(s.tenantId),
        count: s._count,
      }));
    }

    return [];
  }
}
