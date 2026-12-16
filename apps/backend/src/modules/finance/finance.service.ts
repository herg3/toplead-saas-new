/**
 * 文件路径: src/modules/finance/finance.service.ts
 * 功能: 财务报表服务
 */

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class FinanceService {
  constructor(private prisma: PrismaService) {}

  /**
   * 获取财务统计概览
   */
  async getStats(tenantId: number, startDate?: string, endDate?: string) {
    const start = startDate ? new Date(startDate) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

    // 会员卡销售收入（模拟订单统计）
    const cards = await this.prisma.memberCard.findMany({
      where: {
        tenantId,
        createdAt: { gte: start, lte: end },
        status: { not: 3 }, // 排除已退款
      },
      include: { template: true },
    });

    const cardRevenue = cards.reduce(
      (sum, card) => sum + Number(card.template.price),
      0
    );

    // 退款金额
    const refundedCards = await this.prisma.memberCard.findMany({
      where: {
        tenantId,
        status: 3, // 已退款
        updatedAt: { gte: start, lte: end },
      },
      include: { template: true },
    });

    const refundAmount = refundedCards.reduce(
      (sum, card) => sum + Number(card.template.price),
      0
    );

    // 教练佣金支出
    const coachEarnings = await this.prisma.coachEarning.aggregate({
      where: {
        coach: { tenantId },
        createdAt: { gte: start, lte: end },
      },
      _sum: { amount: true },
    });

    const coachCost = Number(coachEarnings._sum.amount || 0);

    // 净收入
    const netRevenue = cardRevenue - refundAmount - coachCost;

    return {
      period: {
        start: start.toISOString().split('T')[0],
        end: end.toISOString().split('T')[0],
      },
      revenue: {
        total: Math.round(cardRevenue * 100) / 100,
        cards: Math.round(cardRevenue * 100) / 100,
      },
      expense: {
        total: Math.round((refundAmount + coachCost) * 100) / 100,
        refund: Math.round(refundAmount * 100) / 100,
        coachCost: Math.round(coachCost * 100) / 100,
      },
      profit: Math.round(netRevenue * 100) / 100,
      cardsSold: cards.length,
      cardsRefunded: refundedCards.length,
    };
  }

  /**
   * 获取收入趋势
   */
  async getRevenueTrend(tenantId: number, period: 'day' | 'week' | 'month' = 'day', count: number = 7) {
    const result = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = count - 1; i >= 0; i--) {
      let startDate: Date;
      let endDate: Date;
      let label: string;

      if (period === 'day') {
        startDate = new Date(today);
        startDate.setDate(startDate.getDate() - i);
        endDate = new Date(startDate);
        endDate.setDate(endDate.getDate() + 1);
        label = startDate.toISOString().split('T')[0];
      } else if (period === 'week') {
        startDate = new Date(today);
        startDate.setDate(startDate.getDate() - i * 7);
        endDate = new Date(startDate);
        endDate.setDate(endDate.getDate() + 7);
        label = `第${count - i}周`;
      } else {
        startDate = new Date(today.getFullYear(), today.getMonth() - i, 1);
        endDate = new Date(today.getFullYear(), today.getMonth() - i + 1, 0, 23, 59, 59);
        label = `${startDate.getMonth() + 1}月`;
      }

      const cards = await this.prisma.memberCard.findMany({
        where: {
          tenantId,
          createdAt: { gte: startDate, lt: endDate },
          status: { not: 3 },
        },
        include: { template: true },
      });

      const revenue = cards.reduce(
        (sum, card) => sum + Number(card.template.price),
        0
      );

      result.push({
        label,
        date: startDate.toISOString().split('T')[0],
        revenue: Math.round(revenue * 100) / 100,
        count: cards.length,
      });
    }

    return result;
  }

  /**
   * 获取收入分类统计
   */
  async getRevenueByCategory(tenantId: number, startDate?: string, endDate?: string) {
    const start = startDate ? new Date(startDate) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

    // 按卡类型分组
    const cards = await this.prisma.memberCard.findMany({
      where: {
        tenantId,
        createdAt: { gte: start, lte: end },
        status: { not: 3 },
      },
      include: { template: true },
    });

    const categoryStats: Record<string, { count: number; revenue: number }> = {};

    cards.forEach((card) => {
      const type = card.template.type;
      if (!categoryStats[type]) {
        categoryStats[type] = { count: 0, revenue: 0 };
      }
      categoryStats[type].count++;
      categoryStats[type].revenue += Number(card.template.price);
    });

    const typeNames: Record<string, string> = {
      TIMES: '次卡',
      DURATION: '期限卡',
      UNLIMITED: '无限卡',
    };

    return Object.entries(categoryStats).map(([type, stats]) => ({
      type,
      name: typeNames[type] || type,
      count: stats.count,
      revenue: Math.round(stats.revenue * 100) / 100,
    }));
  }

  /**
   * 获取教练收入明细
   */
  async getCoachEarnings(tenantId: number, startDate?: string, endDate?: string) {
    const start = startDate ? new Date(startDate) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

    const coaches = await this.prisma.coach.findMany({
      where: { tenantId, status: 1 },
    });

    const result = await Promise.all(
      coaches.map(async (coach) => {
        const earnings = await this.prisma.coachEarning.aggregate({
          where: {
            coachId: coach.id,
            createdAt: { gte: start, lte: end },
          },
          _sum: { amount: true },
          _count: true,
        });

        const completedLessons = await this.prisma.courseSchedule.count({
          where: {
            coachId: coach.id,
            status: 'COMPLETED',
            startTime: { gte: start, lte: end },
          },
        });

        return {
          coachId: coach.id,
          coachName: coach.name,
          avatar: coach.avatar,
          completedLessons,
          earnings: Math.round(Number(earnings._sum.amount || 0) * 100) / 100,
          earningCount: earnings._count,
        };
      })
    );

    return result.sort((a, b) => b.earnings - a.earnings);
  }

  /**
   * 获取退款记录
   */
  async getRefundRecords(tenantId: number, page: number = 1, pageSize: number = 20) {
    const skip = (page - 1) * pageSize;

    const [list, total] = await Promise.all([
      this.prisma.memberCard.findMany({
        where: { tenantId, status: 3 },
        include: {
          user: {
            select: { id: true, nickname: true, phone: true },
          },
          template: {
            select: { name: true, type: true, price: true },
          },
        },
        orderBy: { updatedAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.memberCard.count({
        where: { tenantId, status: 3 },
      }),
    ]);

    return {
      list: list.map((card) => ({
        id: card.id,
        cardNo: card.cardNo,
        user: card.user,
        templateName: card.template.name,
        amount: card.template.price,
        refundedAt: card.updatedAt,
      })),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  /**
   * 导出财务报表数据
   */
  async exportReport(tenantId: number, startDate: string, endDate: string) {
    const stats = await this.getStats(tenantId, startDate, endDate);
    const trend = await this.getRevenueTrend(tenantId, 'day', 30);
    const categories = await this.getRevenueByCategory(tenantId, startDate, endDate);
    const coachEarnings = await this.getCoachEarnings(tenantId, startDate, endDate);

    return {
      exportTime: new Date().toISOString(),
      period: { startDate, endDate },
      summary: stats,
      dailyTrend: trend,
      categoryBreakdown: categories,
      coachEarnings,
    };
  }
}
