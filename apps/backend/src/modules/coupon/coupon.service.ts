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
  QueryPointRecordsDto,
  QueryPointRedeemItemsDto,
  RedeemPointItemDto,
  UpdateCouponRuleDto,
  UpdatePointRewardRuleDto,
  UpsertPointRedeemItemDto,
} from './dto/coupon.dto';

type PointRewardEvent =
  | 'BOOKING_VERIFIED'
  | 'CLASS_COMPLETED'
  | 'MEMBER_CARD_PURCHASED'
  | 'INVITE_NEW_CUSTOMER'
  | 'ACTIVITY_REGISTERED'
  | 'ACTIVITY_PAID'
  | 'ACTIVITY_COMPLETED'
  | 'BIRTHDAY_CARE'
  | 'DAILY_CHECKIN'
  | 'MALL_ORDER_COMPLETED';

type PointRedeemType = 'COURSE' | 'MEMBER_CARD' | 'ACTIVITY' | 'PHYSICAL';

const POINT_REWARD_EVENTS: Array<{
  eventType: PointRewardEvent;
  points: number;
  maxPerDay: number;
  maxPerMonth: number;
  maxPerUser: number;
  totalLimit: number;
  description: string;
}> = [
  { eventType: 'BOOKING_VERIFIED', points: 5, maxPerDay: 0, maxPerMonth: 0, maxPerUser: 0, totalLimit: 0, description: '预约核销奖励' },
  { eventType: 'CLASS_COMPLETED', points: 10, maxPerDay: 0, maxPerMonth: 0, maxPerUser: 0, totalLimit: 0, description: '上课完成奖励' },
  { eventType: 'MEMBER_CARD_PURCHASED', points: 20, maxPerDay: 0, maxPerMonth: 0, maxPerUser: 0, totalLimit: 0, description: '会员开卡奖励' },
  { eventType: 'INVITE_NEW_CUSTOMER', points: 10, maxPerDay: 0, maxPerMonth: 0, maxPerUser: 0, totalLimit: 0, description: '邀请新客奖励' },
  { eventType: 'ACTIVITY_REGISTERED', points: 5, maxPerDay: 0, maxPerMonth: 0, maxPerUser: 0, totalLimit: 0, description: '活动报名奖励' },
  { eventType: 'ACTIVITY_PAID', points: 10, maxPerDay: 0, maxPerMonth: 0, maxPerUser: 0, totalLimit: 0, description: '活动支付奖励' },
  { eventType: 'ACTIVITY_COMPLETED', points: 10, maxPerDay: 0, maxPerMonth: 0, maxPerUser: 0, totalLimit: 0, description: '活动完成奖励' },
  { eventType: 'BIRTHDAY_CARE', points: 20, maxPerDay: 1, maxPerMonth: 1, maxPerUser: 0, totalLimit: 0, description: '生日关怀奖励' },
  { eventType: 'DAILY_CHECKIN', points: 2, maxPerDay: 1, maxPerMonth: 0, maxPerUser: 0, totalLimit: 0, description: '每日签到奖励' },
  { eventType: 'MALL_ORDER_COMPLETED', points: 10, maxPerDay: 0, maxPerMonth: 0, maxPerUser: 0, totalLimit: 0, description: '商城订单完成奖励' },
];

const POINT_EVENT_SET = new Set(POINT_REWARD_EVENTS.map((item) => item.eventType));

function normalizePointEventType(eventType: string): PointRewardEvent {
  const normalized = String(eventType || '').trim().toUpperCase() as PointRewardEvent;
  if (!POINT_EVENT_SET.has(normalized)) {
    throw new BadRequestException('unsupported point event type');
  }
  return normalized;
}

function pointRecordType(eventType: string) {
  return String(eventType || '').trim().toLowerCase();
}

function localDayRange(date = new Date()) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
}

function localMonthRange(date = new Date()) {
  const start = new Date(date.getFullYear(), date.getMonth(), 1);
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 1);
  return { start, end };
}

function localDateNumber(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return Number(`${date.getFullYear()}${month}${day}`);
}

function dateFromLocalDateNumber(value: number) {
  const text = String(value || '');
  if (!/^\d{8}$/.test(text)) return null;
  const year = Number(text.slice(0, 4));
  const month = Number(text.slice(4, 6)) - 1;
  const day = Number(text.slice(6, 8));
  const date = new Date(year, month, day);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function generateCouponCode(): string {
  return 'CP' + randomBytes(5).toString('hex').toUpperCase();
}

function generateMemberCardNo(tenantId: number): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = randomBytes(3).toString('hex').toUpperCase();
  return `T${tenantId}${timestamp}${random}`;
}

function generatePointMallOrderNo(tenantId: number): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = randomBytes(3).toString('hex').toUpperCase();
  return `PR${tenantId}${timestamp}${random}`;
}

function stringifyNullable(value: unknown) {
  return value === undefined || value === null ? null : JSON.stringify(value);
}

function buildRedeemRuleWhere(tenantId: number, ruleId?: number): Prisma.CouponRuleWhereInput {
  return {
    tenantId,
    ...(ruleId ? { id: ruleId } : {}),
    isEnabled: true,
    triggerValue: { gt: 0 },
    OR: [
      { type: 'POINTS_REDEEM' },
      { triggerType: { in: ['points_redeem', 'points_threshold'] } },
    ],
  };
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

  async getRedeemRules(tenantId: number) {
    return this.prisma.couponRule.findMany({
      where: buildRedeemRuleWhere(tenantId),
      orderBy: [{ triggerValue: 'asc' }, { createdAt: 'desc' }],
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

  // ==================== 用户积分 ====================

  async ensureDefaultPointRewardRules(tenantId: number) {
    await Promise.all(
      POINT_REWARD_EVENTS.map((rule) =>
        this.prisma.pointRewardRule.upsert({
          where: { tenantId_eventType: { tenantId, eventType: rule.eventType } },
          create: {
            tenantId,
            eventType: rule.eventType,
            points: rule.points,
            maxPerDay: rule.maxPerDay,
            maxPerMonth: rule.maxPerMonth,
            maxPerUser: rule.maxPerUser,
            totalLimit: rule.totalLimit,
            description: rule.description,
            isEnabled: true,
          },
          update: {},
        }),
      ),
    );
  }

  async getPointRewardRules(tenantId: number) {
    await this.ensureDefaultPointRewardRules(tenantId);
    return this.prisma.pointRewardRule.findMany({
      where: { tenantId },
      orderBy: { id: 'asc' },
    });
  }

  async updatePointRewardRule(tenantId: number, eventType: string, data: UpdatePointRewardRuleDto) {
    const normalizedEventType = normalizePointEventType(eventType);
    await this.ensureDefaultPointRewardRules(tenantId);

    return this.prisma.pointRewardRule.update({
      where: { tenantId_eventType: { tenantId, eventType: normalizedEventType } },
      data: {
        points: data.points,
        maxPerDay: data.maxPerDay,
        maxPerMonth: data.maxPerMonth,
        maxPerUser: data.maxPerUser,
        totalLimit: data.totalLimit,
        description: data.description,
        isEnabled: data.isEnabled,
      },
    });
  }

  async togglePointRewardRule(tenantId: number, eventType: string, isEnabled: boolean) {
    return this.updatePointRewardRule(tenantId, eventType, { isEnabled });
  }

  async getOwnerPointRecords(tenantId: number, query: QueryPointRecordsDto = {}) {
    const page = query.page || 1;
    const pageSize = query.pageSize || 20;
    const skip = (page - 1) * pageSize;
    const where: Prisma.PointRecordWhereInput = { tenantId };

    if (query.userId) where.userId = query.userId;
    if (query.type?.trim()) where.type = query.type.trim();
    if (query.direction === 'positive') where.points = { gt: 0 };
    if (query.direction === 'negative') where.points = { lt: 0 };

    const [total, list] = await Promise.all([
      this.prisma.pointRecord.count({ where }),
      this.prisma.pointRecord.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return { total, page, pageSize, list };
  }

  async getPointStats(tenantId: number) {
    const [issued, consumed, activeUsers, rules] = await Promise.all([
      this.prisma.pointRecord.aggregate({
        where: { tenantId, points: { gt: 0 } },
        _sum: { points: true },
        _count: { _all: true },
      }),
      this.prisma.pointRecord.aggregate({
        where: { tenantId, points: { lt: 0 } },
        _sum: { points: true },
        _count: { _all: true },
      }),
      this.prisma.pointRecord.groupBy({
        by: ['userId'],
        where: { tenantId },
      }),
      this.getPointRewardRules(tenantId),
    ]);

    const issuedPoints = issued._sum.points || 0;
    const consumedPoints = Math.abs(consumed._sum.points || 0);
    return {
      issuedPoints,
      consumedPoints,
      balancePoints: issuedPoints - consumedPoints,
      issuedRecords: issued._count._all,
      consumedRecords: consumed._count._all,
      activeUsers: activeUsers.length,
      enabledRules: rules.filter((rule) => rule.isEnabled).length,
      totalRules: rules.length,
    };
  }

  async getPointRewardSnapshot(tenantId: number, eventType: string) {
    const normalizedEventType = normalizePointEventType(eventType);
    await this.ensureDefaultPointRewardRules(tenantId);
    const rule = await this.prisma.pointRewardRule.findUnique({
      where: { tenantId_eventType: { tenantId, eventType: normalizedEventType } },
    });
    return {
      eventType: normalizedEventType,
      points: rule?.isEnabled ? Number(rule.points || 0) : 0,
      isEnabled: Boolean(rule?.isEnabled),
      description: rule?.description || '',
    };
  }

  async getPointReports(tenantId: number) {
    const [sourceRows, redeemItems, redeemOrders] = await Promise.all([
      this.prisma.pointRecord.groupBy({
        by: ['type'],
        where: { tenantId },
        _sum: { points: true },
        _count: { _all: true },
      }),
      (this.prisma as any).pointRedeemItem.findMany({
        where: { tenantId },
        select: {
          id: true,
          type: true,
          name: true,
          pointsCost: true,
          stockLimit: true,
          redeemedCount: true,
          status: true,
        },
        orderBy: [{ sortOrder: 'asc' }, { id: 'desc' }],
      }),
      (this.prisma as any).pointRedeemOrder.groupBy({
        by: ['itemId', 'type', 'status'],
        where: { tenantId },
        _sum: { pointsCost: true },
        _count: { _all: true },
      }),
    ]);

    const sourceBreakdown = sourceRows.map((row) => ({
      type: row.type,
      records: row._count._all,
      points: Number(row._sum.points || 0),
      direction: Number(row._sum.points || 0) >= 0 ? 'positive' : 'negative',
    }));

    const orderMap = new Map<number, { orders: number; fulfilledOrders: number; consumedPoints: number }>();
    for (const row of redeemOrders) {
      const current = orderMap.get(Number(row.itemId)) || { orders: 0, fulfilledOrders: 0, consumedPoints: 0 };
      current.orders += Number(row._count._all || 0);
      if (row.status !== 'CANCELLED') {
        current.fulfilledOrders += Number(row._count._all || 0);
        current.consumedPoints += Number(row._sum.pointsCost || 0);
      }
      orderMap.set(Number(row.itemId), current);
    }

    const redemptionConversion = redeemItems.map((item: any) => {
      const stats = orderMap.get(Number(item.id)) || { orders: 0, fulfilledOrders: 0, consumedPoints: 0 };
      const stockLimit = item.stockLimit == null ? null : Number(item.stockLimit);
      const redeemedCount = Number(item.redeemedCount || 0);
      return {
        itemId: Number(item.id),
        type: item.type,
        name: item.name,
        pointsCost: Number(item.pointsCost || 0),
        status: Number(item.status || 0),
        stockLimit,
        redeemedCount,
        remainingStock: stockLimit === null ? null : Math.max(0, stockLimit - redeemedCount),
        orders: stats.orders,
        fulfilledOrders: stats.fulfilledOrders,
        consumedPoints: stats.consumedPoints,
      };
    });

    return { sourceBreakdown, redemptionConversion };
  }

  async getUserPoints(tenantId: number, userId: number): Promise<number> {
    const records = await this.prisma.pointRecord.findMany({
      where: { tenantId, userId },
      select: { points: true },
    });
    return records.reduce((sum, r) => sum + r.points, 0);
  }

  async addPoints(tenantId: number, userId: number, points: number, type: string, description?: string, relatedId?: number) {
    const balance = (await this.getUserPoints(tenantId, userId)) + points;
    return this.prisma.pointRecord.create({
      data: { tenantId, userId, points, balance, type, description, relatedId },
    });
  }

  async awardPointSnapshotByEvent(
    tenantId: number,
    userId: number,
    eventType: string,
    points: number,
    options: { relatedId?: number; description?: string } = {},
  ) {
    const normalizedEventType = normalizePointEventType(eventType);
    const normalizedPoints = Math.max(0, Math.floor(Number(points || 0)));
    if (normalizedPoints <= 0) {
      return { status: 'skipped', reason: 'zero_points', eventType: normalizedEventType };
    }

    const type = pointRecordType(normalizedEventType);
    const relatedId = options.relatedId;
    const record = await this.prisma.$transaction(async (tx) => {
      if (relatedId !== undefined) {
        const existing = await tx.pointRecord.findFirst({
          where: { tenantId, userId, type, relatedId },
          select: { id: true },
        });
        if (existing) return null;
      }

      const pointRecords = await tx.pointRecord.findMany({
        where: { tenantId, userId },
        select: { points: true },
      });
      const balance = pointRecords.reduce((sum, item) => sum + item.points, 0) + normalizedPoints;
      const created = await tx.pointRecord.create({
        data: {
          tenantId,
          userId,
          points: normalizedPoints,
          balance,
          type,
          description: options.description,
          relatedId,
        },
      });
      await tx.pointRewardRule.updateMany({
        where: { tenantId, eventType: normalizedEventType },
        data: { issuedCount: { increment: 1 } },
      });
      return created;
    });

    if (!record) {
      return { status: 'skipped', reason: 'duplicate', eventType: normalizedEventType };
    }

    return { status: 'awarded', eventType: normalizedEventType, record };
  }

  async safeAwardPointSnapshotByEvent(
    tenantId: number,
    userId: number,
    eventType: string,
    points: number,
    options: { relatedId?: number; description?: string } = {},
  ) {
    try {
      return await this.awardPointSnapshotByEvent(tenantId, userId, eventType, points, options);
    } catch (error) {
      console.error('award point snapshot failed', { tenantId, userId, eventType, points, relatedId: options.relatedId, error });
      return { status: 'skipped', reason: 'error', eventType };
    }
  }

  async awardPointsByEvent(
    tenantId: number,
    userId: number,
    eventType: string,
    options: { relatedId?: number; description?: string } = {},
  ) {
    const normalizedEventType = normalizePointEventType(eventType);
    const type = pointRecordType(normalizedEventType);
    const relatedId = options.relatedId;

    await this.ensureDefaultPointRewardRules(tenantId);
    const rule = await this.prisma.pointRewardRule.findUnique({
      where: { tenantId_eventType: { tenantId, eventType: normalizedEventType } },
    });

    if (!rule?.isEnabled || rule.points <= 0) {
      return { status: 'skipped', reason: 'disabled', eventType: normalizedEventType };
    }

    if (relatedId !== undefined) {
      const existing = await this.prisma.pointRecord.findFirst({
        where: { tenantId, userId, type, relatedId },
        select: { id: true },
      });
      if (existing) {
        return { status: 'skipped', reason: 'duplicate', eventType: normalizedEventType };
      }
    }

    const baseWhere: Prisma.PointRecordWhereInput = { tenantId, userId, type };
    if (rule.maxPerUser > 0) {
      const count = await this.prisma.pointRecord.count({ where: baseWhere });
      if (count >= rule.maxPerUser) {
        return { status: 'skipped', reason: 'max_per_user', eventType: normalizedEventType };
      }
    }

    if (rule.maxPerDay > 0) {
      const { start, end } = localDayRange();
      const count = await this.prisma.pointRecord.count({
        where: { ...baseWhere, createdAt: { gte: start, lt: end } },
      });
      if (count >= rule.maxPerDay) {
        return { status: 'skipped', reason: 'max_per_day', eventType: normalizedEventType };
      }
    }

    if (rule.maxPerMonth > 0) {
      const { start, end } = localMonthRange();
      const count = await this.prisma.pointRecord.count({
        where: { ...baseWhere, createdAt: { gte: start, lt: end } },
      });
      if (count >= rule.maxPerMonth) {
        return { status: 'skipped', reason: 'max_per_month', eventType: normalizedEventType };
      }
    }

    if (rule.totalLimit > 0 && rule.issuedCount >= rule.totalLimit) {
      return { status: 'skipped', reason: 'total_limit', eventType: normalizedEventType };
    }

    const record = await this.prisma.$transaction(async (tx) => {
      if (relatedId !== undefined) {
        const existing = await tx.pointRecord.findFirst({
          where: { tenantId, userId, type, relatedId },
          select: { id: true },
        });
        if (existing) return null;
      }

      const pointRecords = await tx.pointRecord.findMany({
        where: { tenantId, userId },
        select: { points: true },
      });
      const balance = pointRecords.reduce((sum, item) => sum + item.points, 0) + rule.points;
      const created = await tx.pointRecord.create({
        data: {
          tenantId,
          userId,
          points: rule.points,
          balance,
          type,
          description: options.description || rule.description,
          relatedId,
        },
      });
      await tx.pointRewardRule.update({
        where: { id: rule.id },
        data: { issuedCount: { increment: 1 } },
      });
      return created;
    });

    if (!record) {
      return { status: 'skipped', reason: 'duplicate', eventType: normalizedEventType };
    }

    return { status: 'awarded', eventType: normalizedEventType, record };
  }

  async safeAwardPointsByEvent(
    tenantId: number,
    userId: number,
    eventType: string,
    options: { relatedId?: number; description?: string } = {},
  ) {
    try {
      return await this.awardPointsByEvent(tenantId, userId, eventType, options);
    } catch (error) {
      console.error('award points failed', { tenantId, userId, eventType, relatedId: options.relatedId, error });
      return { status: 'skipped', reason: 'error', eventType };
    }
  }

  async dailyCheckIn(tenantId: number, userId: number) {
    const result = await this.awardPointsByEvent(tenantId, userId, 'DAILY_CHECKIN', {
      relatedId: localDateNumber(),
    });
    if (result.status !== 'awarded') {
      const checkIn = await this.getCheckInSummary(tenantId, userId);
      return {
        success: false,
        checkedIn: checkIn.checkedInToday,
        reason: result.reason,
        balance: await this.getUserPoints(tenantId, userId),
        checkIn,
      };
    }
    return {
      success: true,
      checkedIn: true,
      record: result.record!,
      balance: result.record!.balance,
      checkIn: await this.getCheckInSummary(tenantId, userId),
    };
  }

  async getCheckInSummary(tenantId: number, userId: number) {
    const today = localDateNumber();
    const records = await this.prisma.pointRecord.findMany({
      where: { tenantId, userId, type: pointRecordType('DAILY_CHECKIN'), relatedId: { not: null } },
      select: { relatedId: true },
      orderBy: { relatedId: 'desc' },
    });
    const checkedDays = new Set(
      records
        .map((record) => Number(record.relatedId || 0))
        .filter((value) => value > 0),
    );
    const checkedInToday = checkedDays.has(today);
    let cursor = dateFromLocalDateNumber(today) || new Date();
    if (!checkedInToday) {
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
    }

    let streakDays = 0;
    while (true) {
      const day = localDateNumber(cursor);
      if (!checkedDays.has(day)) break;
      streakDays += 1;
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
    }

    return {
      checkedInToday,
      streakDays,
      today,
      totalCheckInDays: checkedDays.size,
    };
  }

  async getMyPointTasks(tenantId: number, userId: number) {
    const todayRange = localDayRange();
    const [rules, balance, checkIn, todayRecords, totalRecords] = await Promise.all([
      this.getPointRewardRules(tenantId),
      this.getUserPoints(tenantId, userId),
      this.getCheckInSummary(tenantId, userId),
      this.prisma.pointRecord.groupBy({
        by: ['type'],
        where: { tenantId, userId, createdAt: { gte: todayRange.start, lt: todayRange.end } },
        _count: { _all: true },
      }),
      this.prisma.pointRecord.groupBy({
        by: ['type'],
        where: { tenantId, userId },
        _count: { _all: true },
      }),
    ]);
    const todayCountMap = new Map(todayRecords.map((row) => [row.type, row._count._all]));
    const totalCountMap = new Map(totalRecords.map((row) => [row.type, row._count._all]));
    const taskMeta: Record<string, { title: string; description: string; actionText: string; route?: string; external?: boolean }> = {
      DAILY_CHECKIN: { title: '每日签到', description: '每天签到一次，连续签到会累计天数。', actionText: checkIn.checkedInToday ? '已签到' : '去签到' },
      BOOKING_VERIFIED: { title: '完成预约核销', description: '到店完成预约核销后自动发放。', actionText: '去预约', route: '/pages/user/booking/index' },
      CLASS_COMPLETED: { title: '完成课程', description: '课程完成后自动发放。', actionText: '查看课程', route: '/pages/user/course-list/index' },
      MEMBER_CARD_PURCHASED: { title: '购买会员卡', description: '开通会员卡后自动发放。', actionText: '去开卡', route: '/pages/user/buy-card/index' },
      INVITE_NEW_CUSTOMER: { title: '邀请新客', description: '通过可追踪邀请链路成交后发放。', actionText: '去分享' },
      ACTIVITY_REGISTERED: { title: '报名活动', description: '报名热门活动后自动发放。', actionText: '去活动', route: '/pages/user/activity/index' },
      ACTIVITY_PAID: { title: '支付活动', description: '付费活动支付成功后自动发放。', actionText: '去活动', route: '/pages/user/activity/index' },
      ACTIVITY_COMPLETED: { title: '完成活动', description: '待活动完成/签到流程接入后自动发放。', actionText: '待接入', external: true },
      BIRTHDAY_CARE: { title: '生日关怀', description: '待生日订阅消息和授权流程接入后发放。', actionText: '待接入', external: true },
      MALL_ORDER_COMPLETED: { title: '完成商城订单', description: '确认收货后按下单时规则发放。', actionText: '去商城', route: '/pages/mall/index' },
    };
    const tasks = rules
      .filter((rule) => rule.isEnabled && Number(rule.points || 0) > 0)
      .map((rule) => {
        const meta = taskMeta[rule.eventType] || {
          title: rule.description || rule.eventType,
          description: rule.description || '',
          actionText: '去完成',
        };
        const type = pointRecordType(rule.eventType);
        const completedToday = Number(todayCountMap.get(type) || 0);
        const completedTotal = Number(totalCountMap.get(type) || 0);
        const completed = rule.eventType === 'DAILY_CHECKIN' ? checkIn.checkedInToday : completedToday > 0;
        return {
          eventType: rule.eventType,
          type,
          title: meta.title,
          description: meta.description,
          points: Number(rule.points || 0),
          actionText: meta.actionText,
          route: meta.route || '',
          status: meta.external ? 'pending_workflow' : completed ? 'completed' : 'available',
          completedToday,
          completedTotal,
        };
      });

    return { balance, checkIn, tasks };
  }

  async getPointRecords(tenantId: number, userId: number, page = 1, pageSize = 20) {
    const skip = (page - 1) * pageSize;
    const [total, list] = await Promise.all([
      this.prisma.pointRecord.count({ where: { tenantId, userId } }),
      this.prisma.pointRecord.findMany({
        where: { tenantId, userId },
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    const [balance, checkIn] = await Promise.all([
      this.getUserPoints(tenantId, userId),
      this.getCheckInSummary(tenantId, userId),
    ]);
    return { total, page, pageSize, list, balance, checkIn };
  }

  private mapPointRedeemItem(item: any, balance?: number) {
    const stockLimit = item.stockLimit == null ? null : Number(item.stockLimit);
    const remainingStock = stockLimit == null ? null : Math.max(0, stockLimit - Number(item.redeemedCount || 0));
    return {
      id: item.id,
      type: item.type,
      name: item.name,
      description: item.description || '',
      coverImage: item.coverImage || '',
      pointsCost: Number(item.pointsCost || 0),
      targetId: item.targetId,
      skuId: item.skuId ?? null,
      quantity: Number(item.quantity || 1),
      stockLimit,
      redeemedCount: Number(item.redeemedCount || 0),
      remainingStock,
      perUserLimit: Number(item.perUserLimit || 0),
      status: Number(item.status || 0),
      sortOrder: Number(item.sortOrder || 0),
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      canRedeem: balance === undefined
        ? undefined
        : Number(item.status || 0) === 1 &&
          Number(item.pointsCost || 0) <= balance &&
          (remainingStock === null || remainingStock > 0),
    };
  }

  private mapPointRedeemOrder(order: any) {
    return {
      id: order.id,
      type: order.type,
      pointsCost: Number(order.pointsCost || 0),
      quantity: Number(order.quantity || 1),
      status: order.status,
      fulfillmentType: order.fulfillmentType || '',
      fulfillmentId: order.fulfillmentId ?? null,
      item: order.item ? this.mapPointRedeemItem(order.item) : undefined,
      address: order.addressSnapshotJson ? JSON.parse(order.addressSnapshotJson) : null,
      remark: order.remark || '',
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }

  async getOwnerPointRedeemItems(tenantId: number, query: QueryPointRedeemItemsDto = {}) {
    const where: Record<string, unknown> = { tenantId };
    if (query.type) where.type = query.type;
    if (query.status !== undefined) where.status = query.status;
    const list = await (this.prisma as any).pointRedeemItem.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { id: 'desc' }],
    });
    return list.map((item: any) => this.mapPointRedeemItem(item));
  }

  private async assertPointRedeemTarget(tenantId: number, data: UpsertPointRedeemItemDto) {
    if (data.type === 'COURSE') {
      const course = await this.prisma.course.findFirst({
        where: { id: data.targetId, tenantId, status: 1 },
        select: { id: true },
      });
      if (!course) throw new NotFoundException('course not found or disabled');
    }

    if (data.type === 'MEMBER_CARD') {
      const template = await this.prisma.cardTemplate.findFirst({
        where: { id: data.targetId, tenantId, status: 1 },
        select: { id: true },
      });
      if (!template) throw new NotFoundException('card template not found or disabled');
    }

    if (data.type === 'ACTIVITY') {
      const activity = await (this.prisma as any).activity.findFirst({
        where: { id: data.targetId, tenantId, status: 1 },
        select: { id: true },
      });
      if (!activity) throw new NotFoundException('activity not found or disabled');
    }

    if (data.type === 'PHYSICAL') {
      if (!data.skuId) throw new BadRequestException('skuId is required for physical redemption');
      const sku = await (this.prisma as any).mallProductSku.findFirst({
        where: {
          id: data.skuId,
          tenantId,
          productId: data.targetId,
          status: 1,
          product: { status: 1 },
        },
        select: { id: true },
      });
      if (!sku) throw new NotFoundException('mall product sku not found or disabled');
    }
  }

  async createPointRedeemItem(tenantId: number, data: UpsertPointRedeemItemDto) {
    await this.assertPointRedeemTarget(tenantId, data);
    const item = await (this.prisma as any).pointRedeemItem.create({
      data: {
        tenantId,
        type: data.type,
        name: data.name.trim(),
        description: data.description?.trim() || null,
        coverImage: data.coverImage?.trim() || null,
        pointsCost: data.pointsCost,
        targetId: data.targetId,
        skuId: data.type === 'PHYSICAL' ? data.skuId : null,
        quantity: data.quantity || 1,
        stockLimit: data.stockLimit === undefined ? null : data.stockLimit,
        perUserLimit: data.perUserLimit || 0,
        status: data.status ?? 1,
        sortOrder: data.sortOrder || 0,
      },
    });
    return this.mapPointRedeemItem(item);
  }

  async updatePointRedeemItem(tenantId: number, id: number, data: UpsertPointRedeemItemDto) {
    const existing = await (this.prisma as any).pointRedeemItem.findFirst({ where: { id, tenantId } });
    if (!existing) throw new NotFoundException('redeem item not found');
    await this.assertPointRedeemTarget(tenantId, data);
    const item = await (this.prisma as any).pointRedeemItem.update({
      where: { id },
      data: {
        type: data.type,
        name: data.name.trim(),
        description: data.description?.trim() || null,
        coverImage: data.coverImage?.trim() || null,
        pointsCost: data.pointsCost,
        targetId: data.targetId,
        skuId: data.type === 'PHYSICAL' ? data.skuId : null,
        quantity: data.quantity || 1,
        stockLimit: data.stockLimit === undefined ? null : data.stockLimit,
        perUserLimit: data.perUserLimit || 0,
        status: data.status ?? existing.status,
        sortOrder: data.sortOrder || 0,
      },
    });
    return this.mapPointRedeemItem(item);
  }

  async togglePointRedeemItem(tenantId: number, id: number, status: number) {
    const existing = await (this.prisma as any).pointRedeemItem.findFirst({ where: { id, tenantId } });
    if (!existing) throw new NotFoundException('redeem item not found');
    const item = await (this.prisma as any).pointRedeemItem.update({
      where: { id },
      data: { status },
    });
    return this.mapPointRedeemItem(item);
  }

  async getMyPointRedeemItems(tenantId: number, userId: number, query: QueryPointRedeemItemsDto = {}) {
    const balance = await this.getUserPoints(tenantId, userId);
    const where: Record<string, unknown> = { tenantId, status: 1 };
    if (query.type) where.type = query.type;
    const list = await (this.prisma as any).pointRedeemItem.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { id: 'desc' }],
    });
    return {
      balance,
      list: list.map((item: any) => this.mapPointRedeemItem(item, balance)),
    };
  }

  async getMyPointRedeemOrders(tenantId: number, userId: number) {
    const list = await (this.prisma as any).pointRedeemOrder.findMany({
      where: { tenantId, userId },
      include: { item: true },
      orderBy: { createdAt: 'desc' },
    });
    return list.map((order: any) => this.mapPointRedeemOrder(order));
  }

  async redeemPointItem(tenantId: number, userId: number, itemId: number, data: RedeemPointItemDto = {}) {
    return this.prisma.$transaction(async (tx) => {
      const item = await (tx as any).pointRedeemItem.findFirst({
        where: { id: itemId, tenantId, status: 1 },
      });
      if (!item) throw new NotFoundException('redeem item not found or disabled');

      if (Number(item.stockLimit || 0) > 0 && Number(item.redeemedCount || 0) >= Number(item.stockLimit)) {
        throw new BadRequestException('redeem item is sold out');
      }

      if (Number(item.perUserLimit || 0) > 0) {
        const redeemedByUser = await (tx as any).pointRedeemOrder.count({
          where: { tenantId, userId, itemId: item.id, status: { not: 'CANCELLED' } },
        });
        if (redeemedByUser >= Number(item.perUserLimit)) {
          throw new BadRequestException('redeem limit reached');
        }
      }

      const pointRecords = await tx.pointRecord.findMany({
        where: { tenantId, userId },
        select: { points: true },
      });
      const currentBalance = pointRecords.reduce((sum, record) => sum + record.points, 0);
      const pointsCost = Number(item.pointsCost || 0);
      if (currentBalance < pointsCost) throw new BadRequestException('Insufficient points');

      const stockWhere: any = { id: item.id, tenantId };
      if (item.stockLimit !== null && item.stockLimit !== undefined) {
        stockWhere.redeemedCount = { lt: item.stockLimit };
      }
      const stockResult = await (tx as any).pointRedeemItem.updateMany({
        where: stockWhere,
        data: { redeemedCount: { increment: 1 } },
      });
      if (stockResult.count === 0) throw new BadRequestException('redeem item is sold out');

      const order = await (tx as any).pointRedeemOrder.create({
        data: {
          tenantId,
          userId,
          itemId: item.id,
          type: item.type,
          pointsCost,
          quantity: item.quantity || 1,
          status: 'FULFILLED',
          remark: data.remark?.trim() || null,
        },
      });

      const pointRecord = await tx.pointRecord.create({
        data: {
          tenantId,
          userId,
          points: -pointsCost,
          balance: currentBalance - pointsCost,
          type: `point_redeem_${String(item.type).toLowerCase()}`,
          description: `积分兑换 ${item.name}`,
          relatedId: order.id,
        },
      });

      const fulfillment = await this.fulfillPointRedeemOrder(tx, tenantId, userId, item, order.id, data);
      const updated = await (tx as any).pointRedeemOrder.update({
        where: { id: order.id },
        data: {
          pointRecordId: pointRecord.id,
          fulfillmentType: fulfillment.type,
          fulfillmentId: fulfillment.id,
          targetSnapshotJson: stringifyNullable(fulfillment.snapshot),
          addressSnapshotJson: stringifyNullable(fulfillment.address),
        },
        include: { item: true },
      });
      return this.mapPointRedeemOrder(updated);
    });
  }

  private async fulfillPointRedeemOrder(
    tx: any,
    tenantId: number,
    userId: number,
    item: any,
    orderId: number,
    data: RedeemPointItemDto,
  ) {
    const type = String(item.type) as PointRedeemType;
    if (type === 'COURSE') {
      const course = await tx.course.findFirst({
        where: { id: item.targetId, tenantId, status: 1 },
        select: { id: true, name: true, price: true, coverImage: true },
      });
      if (!course) throw new NotFoundException('course not found or disabled');
      const entitlement = await tx.courseEntitlement.create({
        data: {
          tenantId,
          userId,
          courseId: course.id,
          sourceType: 'POINT_REDEEM',
          sourceRedeemOrderId: orderId,
          remainingUses: item.quantity || 1,
          status: 'ACTIVE',
        },
      });
      return {
        type: 'COURSE_ENTITLEMENT',
        id: entitlement.id,
        snapshot: { courseId: course.id, name: course.name, uses: item.quantity || 1 },
      };
    }

    if (type === 'MEMBER_CARD') {
      const template = await tx.cardTemplate.findFirst({
        where: { id: item.targetId, tenantId, status: 1 },
      });
      if (!template) throw new NotFoundException('card template not found or disabled');
      await tx.tenantUser.upsert({
        where: { tenantId_userId: { tenantId, userId } },
        create: { tenantId, userId },
        update: {},
      });
      const expiredAt = template.days ? new Date(Date.now() + Number(template.days) * 86400000) : null;
      const card = await tx.memberCard.create({
        data: {
          tenantId,
          userId,
          templateId: template.id,
          cardNo: generateMemberCardNo(tenantId),
          remainingTimes: template.times,
          expiredAt,
          saleAmount: new Prisma.Decimal(0),
          saleSource: 'POINT_REDEEM',
          soldAt: new Date(),
          status: 1,
        },
      });
      const existingProfile = await tx.customerProfile.findUnique({
        where: { tenantId_userId: { tenantId, userId } },
      });
      if (existingProfile) {
        await tx.customerProfile.update({
          where: { id: existingProfile.id },
          data: {
            firstCardOpenedAt: existingProfile.firstCardOpenedAt || card.createdAt,
            lastCardOpenedAt: card.createdAt,
          },
        });
      } else {
        await tx.customerProfile.create({
          data: {
            tenantId,
            userId,
            firstCardOpenedAt: card.createdAt,
            lastCardOpenedAt: card.createdAt,
          },
        });
      }
      return {
        type: 'MEMBER_CARD',
        id: card.id,
        snapshot: { templateId: template.id, name: template.name, cardNo: card.cardNo },
      };
    }

    if (type === 'ACTIVITY') {
      const activity = await tx.activity.findFirst({
        where: { id: item.targetId, tenantId, status: 1 },
      });
      if (!activity) throw new NotFoundException('activity not found or disabled');
      const existingRegistration = await tx.activityRegistration.findUnique({
        where: { activityId_userId: { activityId: activity.id, userId } },
      });
      if (existingRegistration && ['PENDING_REVIEW', 'APPROVED', 'REGISTERED'].includes(existingRegistration.status)) {
        throw new BadRequestException('already registered for this activity');
      }
      if (activity.maxParticipants) {
        const count = await tx.activityRegistration.count({
          where: {
            tenantId,
            activityId: activity.id,
            status: { in: ['PENDING_REVIEW', 'APPROVED', 'REGISTERED'] },
          },
        });
        if (count >= activity.maxParticipants) throw new BadRequestException('activity is full');
      }
      const registration = await tx.activityRegistration.upsert({
        where: { activityId_userId: { activityId: activity.id, userId } },
        create: {
          tenantId,
          activityId: activity.id,
          userId,
          status: 'REGISTERED',
          paymentStatus: 'PAID',
          paymentAmountCents: 0,
          paidAt: new Date(),
          registeredAt: new Date(),
        },
        update: {
          status: 'REGISTERED',
          paymentStatus: 'PAID',
          paymentAmountCents: 0,
          paidAt: new Date(),
          cancelledAt: null,
          reviewedAt: null,
          reviewedBy: null,
          reviewNote: null,
        },
      });
      return {
        type: 'ACTIVITY_REGISTRATION',
        id: registration.id,
        snapshot: { activityId: activity.id, title: activity.title },
      };
    }

    if (type === 'PHYSICAL') {
      const tenant = await tx.tenant.findFirst({
        where: { id: tenantId, status: 1 },
        select: { mallEnabled: true, mallConfig: { select: { enabled: true } } },
      });
      if (!tenant?.mallEnabled || tenant.mallConfig?.enabled === false) {
        throw new BadRequestException('Mall is not enabled');
      }
      const address = await tx.mallUserAddress.findFirst({
        where: {
          tenantId,
          userId,
          ...(data.addressId ? { id: data.addressId } : { isDefault: true }),
        },
      });
      if (!address) throw new BadRequestException('shipping address is required');

      const sku = await tx.mallProductSku.findFirst({
        where: {
          id: item.skuId,
          tenantId,
          productId: item.targetId,
          status: 1,
          product: { status: 1 },
        },
        include: { product: true },
      });
      if (!sku) throw new NotFoundException('mall product sku not found or disabled');
      const quantity = item.quantity || 1;
      const skuStock = await tx.mallProductSku.updateMany({
        where: { id: sku.id, tenantId, stock: { gte: quantity } },
        data: { stock: { decrement: quantity } },
      });
      if (skuStock.count === 0) throw new BadRequestException('Insufficient stock');

      const addressSnapshot = {
        id: address.id,
        receiverName: address.receiverName,
        phone: address.phone,
        province: address.province,
        city: address.city,
        district: address.district,
        detail: address.detail,
        postalCode: address.postalCode || '',
        fullAddress: `${address.province}${address.city}${address.district}${address.detail}`,
      };
      const mallOrder = await tx.mallOrder.create({
        data: {
          tenantId,
          userId,
          orderNo: generatePointMallOrderNo(tenantId),
          status: 'PAID',
          totalAmount: new Prisma.Decimal(0),
          freightAmount: new Prisma.Decimal(0),
          discountAmount: new Prisma.Decimal(0),
          payAmount: new Prisma.Decimal(0),
          paymentMethod: 'POINTS',
          paymentNo: `POINT-${orderId}`,
          addressSnapshotJson: JSON.stringify(addressSnapshot),
          remark: data.remark?.trim() || null,
          paidAt: new Date(),
          pointReward: 0,
          items: {
            create: [{
              tenantId,
              productId: sku.productId,
              skuId: sku.id,
              productName: sku.product.name,
              skuName: sku.name,
              cover: sku.product.cover || null,
              price: new Prisma.Decimal(0),
              quantity,
              totalAmount: new Prisma.Decimal(0),
            }],
          },
        },
      });
      return {
        type: 'MALL_ORDER',
        id: mallOrder.id,
        address: addressSnapshot,
        snapshot: { productId: sku.productId, skuId: sku.id, name: sku.product.name, quantity },
      };
    }

    throw new BadRequestException('unsupported redeem item type');
  }

  async redeemRule(tenantId: number, userId: number, ruleId: number) {
    const rule = await this.prisma.couponRule.findFirst({
      where: buildRedeemRuleWhere(tenantId, ruleId),
    });
    if (!rule) {
      throw new NotFoundException('兑换规则不存在');
    }

    const costPoints = Number(rule.triggerValue || 0);
    if (costPoints <= 0) {
      throw new NotFoundException('兑换规则不存在');
    }

    return this.prisma.$transaction(async (tx) => {
      const pointRecords = await tx.pointRecord.findMany({
        where: { tenantId, userId },
        select: { points: true },
      });
      const currentBalance = pointRecords.reduce((sum, item) => sum + item.points, 0);
      if (currentBalance < costPoints) {
        throw new BadRequestException('积分不足');
      }

      const expiredAt = new Date();
      expiredAt.setDate(expiredAt.getDate() + rule.validDays);

      const coupon = await tx.coupon.create({
        data: {
          tenantId,
          userId,
          ruleId: rule.id,
          code: generateCouponCode(),
          type: rule.couponType,
          value: rule.couponValue,
          minOrderAmount: rule.minOrderAmount,
          description: rule.description || rule.name,
          expiredAt,
          status: 0,
          sourceType: 'points_redeem',
        },
        include: {
          rule: {
            select: { name: true },
          },
        },
      });

      await tx.pointRecord.create({
        data: {
          tenantId,
          userId,
          points: -costPoints,
          balance: currentBalance - costPoints,
          type: 'coupon_redeem',
          description: `积分兑换 ${rule.name}`,
          relatedId: coupon.id,
        },
      });

      return coupon;
    });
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
