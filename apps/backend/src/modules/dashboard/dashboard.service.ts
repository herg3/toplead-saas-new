/**
 * 文件路径: src/modules/dashboard/dashboard.service.ts
 * 功能: 数据概览服务
 */

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  /**
   * 获取今日统计数据
   */
  async getTodayStats(tenantId: number) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // 今日新增会员
    const newMembers = await this.prisma.tenantUser.count({
      where: {
        tenantId,
        role: 'USER',
        createdAt: { gte: today, lt: tomorrow },
      },
    });

    // 今日预约数
    const todayBookings = await this.prisma.booking.count({
      where: {
        tenantId,
        createdAt: { gte: today, lt: tomorrow },
      },
    });

    // 今日上课人次
    const todayAttendance = await this.prisma.booking.count({
      where: {
        tenantId,
        status: { in: ['CHECKED_IN', 'COMPLETED'] },
        schedule: {
          startTime: { gte: today, lt: tomorrow },
        },
      },
    });

    // 今日营业额（模拟，实际需要订单表）
    // 这里简单用会员卡购买数 * 平均价格估算
    const todayCards = await this.prisma.memberCard.count({
      where: {
        tenantId,
        createdAt: { gte: today, lt: tomorrow },
      },
    });

    const avgCardPrice = await this.prisma.cardTemplate.aggregate({
      where: { tenantId, status: 1 },
      _avg: { price: true },
    });

    const todayRevenue = todayCards * Number(avgCardPrice._avg.price || 0);

    return {
      newMembers,
      todayBookings,
      todayAttendance,
      todayRevenue: Math.round(todayRevenue * 100) / 100,
    };
  }

  /**
   * 获取本周趋势数据
   */
  async getWeekTrend(tenantId: number) {
    const result = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);

      // 当日预约数
      const bookings = await this.prisma.booking.count({
        where: {
          tenantId,
          createdAt: { gte: date, lt: nextDate },
        },
      });

      // 当日完成课程数
      const completedLessons = await this.prisma.booking.count({
        where: {
          tenantId,
          status: 'COMPLETED',
          schedule: {
            startTime: { gte: date, lt: nextDate },
          },
        },
      });

      // 当日新会员
      const newMembers = await this.prisma.tenantUser.count({
        where: {
          tenantId,
          role: 'USER',
          createdAt: { gte: date, lt: nextDate },
        },
      });

      result.push({
        date: date.toISOString().split('T')[0],
        weekday: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][date.getDay()],
        bookings,
        completedLessons,
        newMembers,
      });
    }

    return result;
  }

  /**
   * 获取最新订单/预约
   */
  async getRecentBookings(tenantId: number, limit: number = 10) {
    return this.prisma.booking.findMany({
      where: { tenantId },
      include: {
        user: {
          select: { id: true, nickname: true, phone: true, avatar: true },
        },
        schedule: {
          include: {
            course: {
              select: { id: true, name: true, type: true },
            },
            coach: {
              select: { id: true, name: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  /**
   * 获取即将到期的会员卡
   */
  async getExpiringCards(tenantId: number, days: number = 7, limit: number = 10) {
    const expiringDate = new Date();
    expiringDate.setDate(expiringDate.getDate() + days);

    return this.prisma.memberCard.findMany({
      where: {
        tenantId,
        status: 1,
        expiredAt: {
          lte: expiringDate,
          gte: new Date(),
        },
      },
      include: {
        user: {
          select: { id: true, nickname: true, phone: true },
        },
        template: {
          select: { name: true, type: true },
        },
      },
      orderBy: { expiredAt: 'asc' },
      take: limit,
    });
  }

  /**
   * 获取教练课时排行
   */
  async getCoachRanking(tenantId: number, limit: number = 5) {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const coaches = await this.prisma.coach.findMany({
      where: { tenantId, status: 1 },
      select: {
        id: true,
        name: true,
        avatar: true,
        _count: {
          select: {
            schedules: {
              where: {
                status: 'COMPLETED',
                startTime: { gte: monthStart },
              },
            },
          },
        },
      },
    });

    return coaches
      .map((coach) => ({
        id: coach.id,
        name: coach.name,
        avatar: coach.avatar,
        lessonCount: coach._count.schedules,
      }))
      .sort((a, b) => b.lessonCount - a.lessonCount)
      .slice(0, limit);
  }

  /**
   * 获取热门课程
   */
  async getPopularCourses(tenantId: number, limit: number = 5) {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const courses = await this.prisma.course.findMany({
      where: { tenantId, status: 1 },
      include: {
        _count: {
          select: {
            schedules: {
              where: {
                startTime: { gte: monthStart },
              },
            },
          },
        },
      },
    });

    // 计算每个课程的预约总数
    const courseStats = await Promise.all(
      courses.map(async (course) => {
        const bookingCount = await this.prisma.booking.count({
          where: {
            schedule: {
              courseId: course.id,
              startTime: { gte: monthStart },
            },
          },
        });

        return {
          id: course.id,
          name: course.name,
          coverImage: course.coverImage,
          type: course.type,
          scheduleCount: course._count.schedules,
          bookingCount,
        };
      })
    );

    return courseStats
      .sort((a, b) => b.bookingCount - a.bookingCount)
      .slice(0, limit);
  }

  /**
   * 获取待处理事项
   */
  async getPendingTasks(tenantId: number) {
    const now = new Date();
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    // 待确认预约
    const pendingBookings = await this.prisma.booking.count({
      where: { tenantId, status: 'PENDING' },
    });

    // 今日待核销
    const todayPendingVerify = await this.prisma.booking.count({
      where: {
        tenantId,
        status: 'CONFIRMED',
        schedule: {
          startTime: { lte: todayEnd },
        },
      },
    });

    // 即将到期会员(7天内)
    const expiringDate = new Date();
    expiringDate.setDate(expiringDate.getDate() + 7);
    const expiringMembers = await this.prisma.memberCard.count({
      where: {
        tenantId,
        status: 1,
        expiredAt: { lte: expiringDate, gte: now },
      },
    });

    // 待处理反馈
    const pendingFeedbacks = await this.prisma.feedback.count({
      where: { tenantId, status: 0 },
    });

    return {
      pendingBookings,
      todayPendingVerify,
      expiringMembers,
      pendingFeedbacks,
      total: pendingBookings + todayPendingVerify + expiringMembers + pendingFeedbacks,
    };
  }

  /**
   * 获取月度统计概览
   */
  async getMonthlyOverview(tenantId: number) {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

    // 本月新会员
    const thisMonthMembers = await this.prisma.tenantUser.count({
      where: {
        tenantId,
        role: 'USER',
        createdAt: { gte: monthStart },
      },
    });

    // 上月新会员
    const lastMonthMembers = await this.prisma.tenantUser.count({
      where: {
        tenantId,
        role: 'USER',
        createdAt: { gte: lastMonthStart, lte: lastMonthEnd },
      },
    });

    // 本月完成课程
    const thisMonthLessons = await this.prisma.booking.count({
      where: {
        tenantId,
        status: 'COMPLETED',
        schedule: { startTime: { gte: monthStart } },
      },
    });

    // 上月完成课程
    const lastMonthLessons = await this.prisma.booking.count({
      where: {
        tenantId,
        status: 'COMPLETED',
        schedule: {
          startTime: { gte: lastMonthStart, lte: lastMonthEnd },
        },
      },
    });

    // 计算环比
    const memberGrowth = lastMonthMembers > 0
      ? Math.round(((thisMonthMembers - lastMonthMembers) / lastMonthMembers) * 100)
      : thisMonthMembers > 0 ? 100 : 0;

    const lessonGrowth = lastMonthLessons > 0
      ? Math.round(((thisMonthLessons - lastMonthLessons) / lastMonthLessons) * 100)
      : thisMonthLessons > 0 ? 100 : 0;

    return {
      thisMonth: {
        members: thisMonthMembers,
        lessons: thisMonthLessons,
      },
      lastMonth: {
        members: lastMonthMembers,
        lessons: lastMonthLessons,
      },
      growth: {
        members: memberGrowth,
        lessons: lessonGrowth,
      },
    };
  }
}
