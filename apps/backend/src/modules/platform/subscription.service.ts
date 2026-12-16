/**
 * 文件路径: src/modules/platform/subscription.service.ts
 * 功能: 订阅套餐管理服务
 */

import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  QuerySubscriptionPlanDto,
  CreateSubscriptionPlanDto,
  UpdateSubscriptionPlanDto,
  QueryTenantSubscriptionDto,
  CreateTenantSubscriptionDto,
} from './dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class SubscriptionService {
  constructor(private prisma: PrismaService) {}

  // ==================== 套餐管理 ====================

  /**
   * 获取套餐列表
   */
  async findAllPlans(query: QuerySubscriptionPlanDto) {
    const where: Prisma.SubscriptionPlanWhereInput = {};
    if (query.status !== undefined) {
      where.status = query.status;
    }

    const page = query.page || 1;
    const pageSize = query.pageSize || 10;

    const [list, total] = await Promise.all([
      this.prisma.subscriptionPlan.findMany({
        where,
        orderBy: { sortOrder: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.subscriptionPlan.count({ where }),
    ]);

    return { list, total, page, pageSize };
  }

  /**
   * 获取套餐详情
   */
  async findOnePlan(id: number) {
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { id },
      include: {
        _count: { select: { subscriptions: true } },
      },
    });
    if (!plan) {
      throw new NotFoundException('套餐不存在');
    }
    return plan;
  }

  /**
   * 创建套餐
   */
  async createPlan(dto: CreateSubscriptionPlanDto) {
    return this.prisma.subscriptionPlan.create({
      data: {
        name: dto.name,
        displayName: dto.displayName,
        price: dto.price,
        yearlyPrice: dto.yearlyPrice,
        maxUsers: dto.maxUsers || 100,
        maxCourses: dto.maxCourses || 50,
        maxCoaches: dto.maxCoaches || 10,
        features: dto.features,
        commissionRate: dto.commissionRate || 0.02,
        status: dto.status ?? 1,
        sortOrder: dto.sortOrder,
      },
    });
  }

  /**
   * 更新套餐
   */
  async updatePlan(id: number, dto: UpdateSubscriptionPlanDto) {
    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { id } });
    if (!plan) {
      throw new NotFoundException('套餐不存在');
    }

    return this.prisma.subscriptionPlan.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.displayName !== undefined && { displayName: dto.displayName }),
        ...(dto.price !== undefined && { price: dto.price }),
        ...(dto.yearlyPrice !== undefined && { yearlyPrice: dto.yearlyPrice }),
        ...(dto.maxUsers !== undefined && { maxUsers: dto.maxUsers }),
        ...(dto.maxCourses !== undefined && { maxCourses: dto.maxCourses }),
        ...(dto.maxCoaches !== undefined && { maxCoaches: dto.maxCoaches }),
        ...(dto.features !== undefined && { features: dto.features }),
        ...(dto.commissionRate !== undefined && { commissionRate: dto.commissionRate }),
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
      },
    });
  }

  /**
   * 删除套餐(软删除)
   */
  async deletePlan(id: number) {
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { id },
      include: { _count: { select: { subscriptions: true } } },
    });
    if (!plan) {
      throw new NotFoundException('套餐不存在');
    }
    if (plan._count.subscriptions > 0) {
      throw new BadRequestException('该套餐有关联订阅，无法删除');
    }

    return this.prisma.subscriptionPlan.update({
      where: { id },
      data: { status: 0 },
    });
  }

  // ==================== 商户订阅管理 ====================

  /**
   * 获取订阅记录列表
   */
  async findAllSubscriptions(query: QueryTenantSubscriptionDto) {
    const { tenantId, planId, status, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;

    const where: Prisma.TenantSubscriptionWhereInput = {};
    if (tenantId) where.tenantId = tenantId;
    if (planId) where.planId = planId;
    if (status !== undefined) where.status = status;

    const [list, total] = await Promise.all([
      this.prisma.tenantSubscription.findMany({
        where,
        include: {
          tenant: { select: { id: true, name: true, logo: true } },
          plan: { select: { id: true, name: true, displayName: true } },
        },
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.tenantSubscription.count({ where }),
    ]);

    return { list, total, page, pageSize };
  }

  /**
   * 创建订阅(续费/升级)
   */
  async createSubscription(dto: CreateTenantSubscriptionDto, operatorId: number) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: dto.tenantId } });
    if (!tenant) {
      throw new NotFoundException('商户不存在');
    }

    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { id: dto.planId } });
    if (!plan || plan.status !== 1) {
      throw new NotFoundException('套餐不存在或已禁用');
    }

    return this.prisma.$transaction(async (tx) => {
      // 将之前的订阅标记为过期
      await tx.tenantSubscription.updateMany({
        where: { tenantId: dto.tenantId, status: 1 },
        data: { status: 2 },
      });

      // 创建新订阅
      const subscription = await tx.tenantSubscription.create({
        data: {
          tenantId: dto.tenantId,
          planId: dto.planId,
          expiredAt: new Date(dto.expiredAt),
          amount: dto.amount,
          paymentMethod: dto.paymentMethod,
          paymentNo: dto.paymentNo,
          remark: dto.remark,
          status: 1,
        },
      });

      // 更新商户到期时间
      await tx.tenant.update({
        where: { id: dto.tenantId },
        data: { expiredAt: new Date(dto.expiredAt) },
      });

      // 记录平台财务
      await tx.platformFinance.create({
        data: {
          tenantId: dto.tenantId,
          type: 'subscription',
          amount: dto.amount,
          direction: 'in',
          relatedId: subscription.id,
          relatedType: 'subscription',
          description: `商户订阅: ${tenant.name} - ${plan.displayName}`,
          status: 1,
          processedAt: new Date(),
          processedBy: operatorId,
        },
      });

      return subscription;
    });
  }

  /**
   * 获取即将到期的商户
   */
  async getExpiringTenants(days: number = 7) {
    const deadline = new Date();
    deadline.setDate(deadline.getDate() + days);

    return this.prisma.tenant.findMany({
      where: {
        status: 1,
        expiredAt: { lte: deadline },
      },
      include: {
        subscriptions: {
          where: { status: 1 },
          take: 1,
          include: { plan: true },
        },
      },
      orderBy: { expiredAt: 'asc' },
    });
  }

  /**
   * 获取订阅统计
   */
  async getSubscriptionStats() {
    const [totalTenants, activeTenants, expiringCount, totalRevenue] = await Promise.all([
      this.prisma.tenant.count(),
      this.prisma.tenant.count({ where: { status: 1 } }),
      this.prisma.tenant.count({
        where: {
          status: 1,
          expiredAt: { lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
        },
      }),
      this.prisma.tenantSubscription.aggregate({
        _sum: { amount: true },
        where: { status: 1 },
      }),
    ]);

    // 按套餐统计
    const planStats = await this.prisma.tenantSubscription.groupBy({
      by: ['planId'],
      where: { status: 1 },
      _count: true,
    });

    const plans = await this.prisma.subscriptionPlan.findMany({
      where: { id: { in: planStats.map(p => p.planId) } },
    });

    return {
      totalTenants,
      activeTenants,
      expiringCount,
      totalRevenue: totalRevenue._sum.amount || 0,
      planStats: planStats.map(p => ({
        ...p,
        plan: plans.find(plan => plan.id === p.planId),
      })),
    };
  }
}
