/**
 * 优惠券服务 - 规则管理、优惠券发放与查询
 */
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { randomBytes } from 'crypto';
import {
  BatchIssueCouponDto,
  CouponRuleDto,
  IssueCouponDto,
  UpdateCouponRuleDto,
} from './dto/coupon.dto';

function generateCouponCode(): string {
  return 'CP' + randomBytes(5).toString('hex').toUpperCase();
}

@Injectable()
export class CouponService {
  constructor(private prisma: PrismaService) {}

  // ==================== 规则管理 (B端) ====================

  async getRules(tenantId: number) {
    return this.prisma.couponRule.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createRule(tenantId: number, data: CouponRuleDto) {
    return this.prisma.couponRule.create({
      data: {
        tenantId,
        name: data.name,
        type: data.type,
        description: data.description,
        triggerType: data.triggerType,
        triggerValue: data.triggerValue,
        couponType: data.couponType,
        couponValue: data.couponValue,
        minOrderAmount: data.minOrderAmount,
        validDays: data.validDays,
        isEnabled: data.isEnabled ?? true,
      },
    });
  }

  async updateRule(tenantId: number, id: number, data: UpdateCouponRuleDto) {
    const rule = await this.prisma.couponRule.findFirst({ where: { id, tenantId } });
    if (!rule) throw new NotFoundException('规则不存在');
    return this.prisma.couponRule.update({
      where: { id },
      data: {
        name: data.name,
        type: data.type,
        description: data.description,
        triggerType: data.triggerType,
        triggerValue: data.triggerValue,
        couponType: data.couponType,
        couponValue: data.couponValue,
        minOrderAmount: data.minOrderAmount,
        validDays: data.validDays,
        isEnabled: data.isEnabled,
      },
    });
  }

  async deleteRule(tenantId: number, id: number) {
    const rule = await this.prisma.couponRule.findFirst({ where: { id, tenantId } });
    if (!rule) throw new NotFoundException('规则不存在');
    return this.prisma.couponRule.delete({ where: { id } });
  }

  async toggleRule(tenantId: number, id: number, isEnabled: boolean) {
    const rule = await this.prisma.couponRule.findFirst({ where: { id, tenantId } });
    if (!rule) throw new NotFoundException('规则不存在');
    return this.prisma.couponRule.update({ where: { id }, data: { isEnabled } });
  }

  // ==================== 优惠券发放 (B端手动发放) ====================

  async issueCoupon(tenantId: number, data: IssueCouponDto) {
    const code = generateCouponCode();
    const expiredAt = new Date();
    expiredAt.setDate(expiredAt.getDate() + data.validDays);

    return this.prisma.coupon.create({
      data: {
        tenantId,
        userId: data.userId,
        ruleId: data.ruleId,
        code,
        type: data.type,
        value: data.value,
        minOrderAmount: data.minOrderAmount,
        description: data.description,
        expiredAt,
        status: 0,
        sourceType: 'manual_issue',
      },
    });
  }

  async batchIssueCoupon(tenantId: number, data: BatchIssueCouponDto) {
    const expiredAt = new Date();
    expiredAt.setDate(expiredAt.getDate() + data.validDays);

    const coupons = await Promise.all(
      data.userIds.map(async (userId) => {
        const code = generateCouponCode();
        return this.prisma.coupon.create({
          data: {
            tenantId,
            userId,
            code,
            type: data.type,
            value: data.value,
            minOrderAmount: data.minOrderAmount,
            description: data.description,
            expiredAt,
            status: 0,
            sourceType: 'manual_issue',
          },
        });
      })
    );

    return { count: coupons.length, coupons };
  }

  // ==================== 优惠券列表 (B端查看) ====================

  async getCoupons(tenantId: number, params: {
    page?: number;
    pageSize?: number;
    userId?: number;
    status?: number;
    keyword?: string;
  }) {
    const { page = 1, pageSize = 20, userId, status, keyword } = params;
    const skip = (page - 1) * pageSize;

    const where: Prisma.CouponWhereInput = { tenantId };
    if (userId !== undefined) where.userId = userId;
    if (status !== undefined) where.status = status;
    if (keyword) {
      where.OR = [
        { code: { contains: keyword } },
        { description: { contains: keyword } },
      ];
    }

    const [total, list] = await Promise.all([
      this.prisma.coupon.count({ where }),
      this.prisma.coupon.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: { rule: { select: { name: true } } },
      }),
    ]);

    return { total, page, pageSize, list };
  }

  // ==================== 用户端查询 ====================

  async getMyCoupons(tenantId: number, userId: number, status?: number) {
    const now = new Date();
    // 先自动过期
    await this.prisma.coupon.updateMany({
      where: { tenantId, userId, status: 0, expiredAt: { lt: now } },
      data: { status: 2 },
    });

    const where: Prisma.CouponWhereInput = { tenantId, userId };
    if (status !== undefined) where.status = status;
    else where.status = { in: [0, 1, 2] };

    return this.prisma.coupon.findMany({
      where,
      orderBy: [{ status: 'asc' }, { expiredAt: 'asc' }],
      include: { rule: { select: { name: true } } },
    });
  }

  // ==================== 规则触发（预约完成后调用） ====================

  async triggerRules(tenantId: number, userId: number, triggerType: string, triggerValue: number) {
    const rules = await this.prisma.couponRule.findMany({
      where: { tenantId, isEnabled: true, triggerType },
    });

    for (const rule of rules) {
      if (triggerValue >= rule.triggerValue && rule.triggerValue > 0) {
        const alreadyIssued = await this.prisma.coupon.count({
          where: {
            tenantId,
            userId,
            ruleId: rule.id,
            sourceType: 'rule_trigger',
          },
        });

        if (alreadyIssued > 0) {
          continue;
        }

        const code = generateCouponCode();
        const expiredAt = new Date();
        expiredAt.setDate(expiredAt.getDate() + rule.validDays);
        await this.prisma.coupon.create({
          data: {
            tenantId,
            userId,
            ruleId: rule.id,
            code,
            type: rule.couponType,
            value: rule.couponValue,
            minOrderAmount: rule.minOrderAmount,
            description: rule.description || rule.name,
            expiredAt,
            status: 0,
            sourceType: 'rule_trigger',
          },
        });
      }
    }
  }
}
