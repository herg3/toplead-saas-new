import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PublicCacheService } from '../../common/redis/public-cache.service';
import { PrismaService } from '../../prisma/prisma.service';
import { UploadService } from '../upload/upload.service';
import { CouponService } from '../coupon/coupon.service';
import {
  ActivityThresholdType,
  QueryActivityDto,
  ReviewActivityRegistrationDto,
  UpdateActivityDto,
  UpsertActivityDto,
} from './dto';

type ActivityWithRegistration = Record<string, any> & {
  registrations?: Array<Record<string, any>>;
};

const ACTIVE_REGISTRATION_STATUSES = ['PENDING_REVIEW', 'APPROVED', 'REGISTERED'];
const OCCUPIED_REGISTRATION_STATUSES = [...ACTIVE_REGISTRATION_STATUSES, 'COMPLETED'];
const COMPLETABLE_REGISTRATION_STATUSES = ['APPROVED', 'REGISTERED'];

@Injectable()
export class ActivityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly publicCacheService: PublicCacheService,
    private readonly uploadService: UploadService,
    private readonly couponService: CouponService,
  ) {}

  async findOwnerList(tenantId: number, query: QueryActivityDto = {}) {
    await this.assertActivityEnabled(tenantId);
    const where: any = { tenantId };
    if (query.status !== undefined) where.status = query.status;
    if (query.keyword?.trim()) {
      where.title = { contains: query.keyword.trim() };
    }

    const list = await (this.prisma as any).activity.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { id: 'desc' }],
      include: {
        _count: { select: { registrations: true } },
      },
    });

    const statsMap = await this.getRegistrationStatsMap(
      tenantId,
      list.map((item: any) => item.id),
    );

    return list.map((item: any) =>
      this.mapActivity({ ...item, registrationStats: statsMap.get(item.id) }, { includeOwnerStats: true }),
    );
  }

  async findOwnerDetail(tenantId: number, id: number) {
    await this.assertActivityEnabled(tenantId);
    const activity = await (this.prisma as any).activity.findFirst({
      where: { id, tenantId },
      include: {
        _count: { select: { registrations: true } },
      },
    });
    if (!activity) throw new NotFoundException('活动不存在');
    const statsMap = await this.getRegistrationStatsMap(tenantId, [activity.id]);
    return this.mapActivity(
      { ...activity, registrationStats: statsMap.get(activity.id) },
      { includeOwnerStats: true },
    );
  }

  async create(tenantId: number, dto: UpsertActivityDto) {
    await this.assertActivityEnabled(tenantId);
    this.validateActivityTimeRange(dto);
    const activity = await (this.prisma as any).activity.create({
      data: {
        tenantId,
        ...this.toActivityData(dto, { isCreate: true }),
      },
    });
    await this.publicCacheService.invalidateActivityPublic(tenantId);
    return this.mapActivity(activity);
  }

  async update(tenantId: number, id: number, dto: UpdateActivityDto) {
    await this.assertActivityEnabled(tenantId);
    await this.findRawActivityOrThrow(tenantId, id);
    this.validateActivityTimeRange(dto);
    const activity = await (this.prisma as any).activity.update({
      where: { id },
      data: this.toActivityData(dto),
    });
    await this.publicCacheService.invalidateActivityPublic(tenantId);
    return this.mapActivity(activity);
  }

  async updateStatus(tenantId: number, id: number, status: number) {
    await this.assertActivityEnabled(tenantId);
    await this.findRawActivityOrThrow(tenantId, id);
    const activity = await (this.prisma as any).activity.update({
      where: { id },
      data: { status },
    });
    await this.publicCacheService.invalidateActivityPublic(tenantId);
    return this.mapActivity(activity);
  }

  async remove(tenantId: number, id: number) {
    await this.assertActivityEnabled(tenantId);
    await this.findRawActivityOrThrow(tenantId, id);
    await (this.prisma as any).activity.update({
      where: { id },
      data: { status: 0 },
    });
    await this.publicCacheService.invalidateActivityPublic(tenantId);
    return { success: true };
  }

  async findPublicList(tenantId: number, userId?: number) {
    if (!userId) {
      return this.publicCacheService.getActivityList(tenantId, () => this.loadPublicList(tenantId));
    }
    return this.loadPublicList(tenantId, userId);
  }

  private async loadPublicList(tenantId: number, userId?: number) {
    await this.assertActivityEnabled(tenantId);
    const now = new Date();
    const list = await (this.prisma as any).activity.findMany({
      where: {
        tenantId,
        status: 1,
        OR: [{ endTime: null }, { endTime: { gte: now } }],
      },
      orderBy: [{ sortOrder: 'asc' }, { id: 'desc' }],
      include: userId
        ? {
            registrations: {
              where: { userId },
              take: 1,
            },
          }
        : undefined,
    });

    return list.map((item: ActivityWithRegistration) => this.mapActivity(item, { includeUserState: true }));
  }

  async findPublicDetail(tenantId: number, id: number, userId?: number) {
    if (!userId) {
      return this.publicCacheService.getActivityDetail(tenantId, id, () => this.loadPublicDetail(tenantId, id));
    }
    return this.loadPublicDetail(tenantId, id, userId);
  }

  private async loadPublicDetail(tenantId: number, id: number, userId?: number) {
    await this.assertActivityEnabled(tenantId);
    const activity = await (this.prisma as any).activity.findFirst({
      where: { id, tenantId, status: 1 },
      include: userId
        ? {
            registrations: {
              where: { userId },
              take: 1,
            },
          }
        : undefined,
    });
    if (!activity) throw new NotFoundException('活动不存在或已下架');
    return this.mapActivity(activity, { includeUserState: true });
  }

  async register(tenantId: number, userId: number, activityId: number) {
    await this.assertActivityEnabled(tenantId);
    const registration = await (this.prisma as any).$transaction(async (tx: any) => {
      const activity = await this.findActiveActivityOrThrow(tenantId, activityId, tx);
      this.assertRegistrationWindow(activity);
      await this.assertThresholdSatisfied(tenantId, userId, activity, tx);
      await this.assertCapacityAvailable(tenantId, activityId, activity.maxParticipants, tx);

      const existing = await tx.activityRegistration.findUnique({
        where: { activityId_userId: { activityId, userId } },
      });

      if (existing && OCCUPIED_REGISTRATION_STATUSES.includes(existing.status)) {
        throw new BadRequestException('您已报名该活动');
      }

      const status = activity.approvalMode === 'MANUAL' ? 'PENDING_REVIEW' : 'REGISTERED';
      const paymentStatus = activity.paymentRequired ? 'UNPAID' : 'NOT_REQUIRED';
      const data = {
        tenantId,
        activityId,
        userId,
        status,
        paymentStatus,
        paymentAmountCents: activity.paymentRequired ? activity.priceCents || 0 : 0,
        registeredAt: new Date(),
        cancelledAt: null,
        reviewedAt: null,
        reviewedBy: null,
        reviewNote: null,
        paidAt: null,
      };

      return existing
        ? tx.activityRegistration.update({
            where: { id: existing.id },
            data,
          })
        : tx.activityRegistration.create({ data });
    });
    await this.couponService.safeAwardPointsByEvent(tenantId, userId, 'ACTIVITY_REGISTERED', {
      relatedId: registration.id,
    });

    return {
      success: true,
      registration,
    };
  }

  async cancelRegistration(tenantId: number, userId: number, activityId: number) {
    await this.assertActivityEnabled(tenantId);
    await this.findRawActivityOrThrow(tenantId, activityId);
    const existing = await (this.prisma as any).activityRegistration.findUnique({
      where: { activityId_userId: { activityId, userId } },
    });

    if (!existing || existing.tenantId !== tenantId || !ACTIVE_REGISTRATION_STATUSES.includes(existing.status)) {
      throw new BadRequestException('当前没有有效报名');
    }

    await (this.prisma as any).activityRegistration.update({
      where: { id: existing.id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
      },
    });

    return { success: true };
  }

  async findOwnerRegistrations(tenantId: number, activityId: number) {
    await this.assertActivityEnabled(tenantId);
    await this.findRawActivityOrThrow(tenantId, activityId);
    const list = await (this.prisma as any).activityRegistration.findMany({
      where: { tenantId, activityId },
      include: { user: { select: { id: true, nickname: true, phone: true, avatar: true } } },
      orderBy: { registeredAt: 'desc' },
    });
    return list.map((item: any) => this.mapRegistration(item));
  }

  async reviewRegistration(
    tenantId: number,
    activityId: number,
    registrationId: number,
    ownerUserId: number,
    dto: ReviewActivityRegistrationDto,
  ) {
    await this.assertActivityEnabled(tenantId);
    await this.findRawActivityOrThrow(tenantId, activityId);
    const registration = await (this.prisma as any).activityRegistration.findFirst({
      where: { id: registrationId, tenantId, activityId },
    });
    if (!registration) throw new NotFoundException('报名记录不存在');
    if (registration.status !== 'PENDING_REVIEW') {
      throw new BadRequestException('当前报名状态不支持审核');
    }

    const nextStatus = dto.action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    const updated = await (this.prisma as any).activityRegistration.update({
      where: { id: registration.id },
      data: {
        status: nextStatus,
        reviewedAt: new Date(),
        reviewedBy: ownerUserId,
        reviewNote: this.normalizeText(dto.reviewNote),
        cancelledAt: nextStatus === 'REJECTED' ? new Date() : null,
      },
      include: { user: { select: { id: true, nickname: true, phone: true, avatar: true } } },
    });
    return this.mapRegistration(updated);
  }

  async payRegistration(tenantId: number, userId: number, activityId: number) {
    await this.assertActivityEnabled(tenantId);
    const registration = await (this.prisma as any).activityRegistration.findUnique({
      where: { activityId_userId: { activityId, userId } },
      include: { activity: true },
    });
    if (!registration || registration.tenantId !== tenantId) {
      throw new NotFoundException('报名记录不存在');
    }
    if (!ACTIVE_REGISTRATION_STATUSES.includes(registration.status)) {
      throw new BadRequestException('当前报名状态不支持支付');
    }
    if (registration.status === 'PENDING_REVIEW') {
      throw new BadRequestException('报名审核通过后才可支付');
    }
    if (!registration.activity?.paymentRequired) {
      throw new BadRequestException('该活动不需要支付');
    }
    if (registration.paymentStatus === 'PAID') {
      return { success: true, registration };
    }

    const updated = await (this.prisma as any).activityRegistration.update({
      where: { id: registration.id },
      data: {
        paymentStatus: 'PAID',
        paidAt: new Date(),
        paymentAmountCents: registration.activity.priceCents || registration.paymentAmountCents || 0,
      },
    });
    await this.couponService.safeAwardPointsByEvent(tenantId, userId, 'ACTIVITY_PAID', {
      relatedId: registration.id,
    });
    return { success: true, registration: updated };
  }

  async completeRegistration(tenantId: number, activityId: number, registrationId: number) {
    await this.assertActivityEnabled(tenantId);
    const activity = await this.findRawActivityOrThrow(tenantId, activityId);
    const registration = await (this.prisma as any).activityRegistration.findFirst({
      where: { id: registrationId, tenantId, activityId },
      include: { user: { select: { id: true, nickname: true, phone: true, avatar: true } } },
    });
    if (!registration) throw new NotFoundException('Activity registration does not exist');
    if (registration.status === 'COMPLETED') return this.mapRegistration(registration);
    if (!COMPLETABLE_REGISTRATION_STATUSES.includes(registration.status)) {
      throw new BadRequestException('Current registration status cannot be completed');
    }
    if (activity.paymentRequired && registration.paymentStatus !== 'PAID') {
      throw new BadRequestException('Paid activity must be paid before completion');
    }

    const updated = await (this.prisma as any).activityRegistration.update({
      where: { id: registration.id },
      data: { status: 'COMPLETED' },
      include: { user: { select: { id: true, nickname: true, phone: true, avatar: true } } },
    });
    await this.couponService.safeAwardPointsByEvent(tenantId, registration.userId, 'ACTIVITY_COMPLETED', {
      relatedId: registration.id,
    });
    return this.mapRegistration(updated);
  }

  private async findRawActivityOrThrow(tenantId: number, id: number, client: any = this.prisma) {
    const activity = await client.activity.findFirst({ where: { id, tenantId } });
    if (!activity) throw new NotFoundException('活动不存在');
    return activity;
  }

  private async assertActivityEnabled(tenantId: number) {
    const tenant = await this.prisma.tenant.findFirst({
      where: { id: tenantId, status: 1 },
      select: { activityEnabled: true },
    });
    if (!tenant?.activityEnabled) {
      throw new ForbiddenException('当前店铺未开启热门活动功能');
    }
  }

  private async findActiveActivityOrThrow(tenantId: number, id: number, client: any = this.prisma) {
    const activity = await client.activity.findFirst({
      where: { id, tenantId, status: 1 },
    });
    if (!activity) throw new NotFoundException('活动不存在或已下架');
    return activity;
  }

  private toActivityData(dto: Partial<UpsertActivityDto>, options: { isCreate?: boolean } = {}) {
    const data: Record<string, any> = {};
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.coverImage !== undefined) data.coverImage = dto.coverImage || null;
    if (dto.description !== undefined) data.description = dto.description || null;
    if (dto.startTime !== undefined) data.startTime = dto.startTime ? new Date(dto.startTime) : null;
    if (dto.endTime !== undefined) data.endTime = dto.endTime ? new Date(dto.endTime) : null;
    if (dto.registrationStartTime !== undefined) {
      data.registrationStartTime = dto.registrationStartTime ? new Date(dto.registrationStartTime) : null;
    }
    if (dto.registrationEndTime !== undefined) {
      data.registrationEndTime = dto.registrationEndTime ? new Date(dto.registrationEndTime) : null;
    }
    if (dto.thresholdType !== undefined || options.isCreate) {
      data.thresholdType = dto.thresholdType || 'NONE';
    }
    if (dto.thresholdConfig !== undefined || options.isCreate) {
      data.thresholdConfigJson = JSON.stringify(dto.thresholdConfig || {});
    }
    if (dto.maxParticipants !== undefined) data.maxParticipants = dto.maxParticipants || null;
    if (dto.approvalMode !== undefined || options.isCreate) data.approvalMode = dto.approvalMode || 'AUTO';
    if (dto.paymentRequired !== undefined || options.isCreate) data.paymentRequired = Boolean(dto.paymentRequired);
    if (dto.priceCents !== undefined || options.isCreate) data.priceCents = dto.priceCents || 0;
    if (dto.sortOrder !== undefined || options.isCreate) data.sortOrder = dto.sortOrder || 0;
    if (dto.status !== undefined || options.isCreate) data.status = dto.status ?? 0;
    return data;
  }

  private validateActivityTimeRange(dto: Partial<UpsertActivityDto>) {
    if (dto.startTime && dto.endTime && new Date(dto.endTime) <= new Date(dto.startTime)) {
      throw new BadRequestException('活动结束时间必须晚于开始时间');
    }
    if (
      dto.registrationStartTime &&
      dto.registrationEndTime &&
      new Date(dto.registrationEndTime) <= new Date(dto.registrationStartTime)
    ) {
      throw new BadRequestException('报名结束时间必须晚于报名开始时间');
    }
  }

  private assertRegistrationWindow(activity: any) {
    const now = new Date();
    if (activity.registrationStartTime && now < activity.registrationStartTime) {
      throw new BadRequestException('活动报名尚未开始');
    }
    if (activity.registrationEndTime && now > activity.registrationEndTime) {
      throw new BadRequestException('活动报名已结束');
    }
    if (activity.endTime && now > activity.endTime) {
      throw new BadRequestException('活动已结束');
    }
  }

  private async assertThresholdSatisfied(tenantId: number, userId: number, activity: any, client: any = this.prisma) {
    const thresholdType = String(activity.thresholdType || 'NONE') as ActivityThresholdType;
    const config = this.parseJsonObject(activity.thresholdConfigJson);

    if (thresholdType === 'NONE') return;

    if (thresholdType === 'ACTIVE_MEMBER_CARD') {
      const count = await this.countActiveMemberCards(tenantId, userId, undefined, client);
      if (count <= 0) throw new BadRequestException('报名该活动需要有效会员卡');
      return;
    }

    if (thresholdType === 'CARD_TEMPLATE') {
      const templateIds = this.parseNumberArray(config.templateIds);
      if (!templateIds.length) throw new BadRequestException('活动报名门槛配置不完整');
      const count = await this.countActiveMemberCards(tenantId, userId, templateIds, client);
      if (count <= 0) throw new BadRequestException('报名该活动需要指定会员卡');
      return;
    }

    if (thresholdType === 'TRAINING_COUNT') {
      const minCount = Number(config.minCount || 0);
      if (!Number.isInteger(minCount) || minCount <= 0) {
        throw new BadRequestException('活动报名门槛配置不完整');
      }
      const completedCount = await client.booking.count({
        where: {
          tenantId,
          userId,
          status: { in: ['CHECKED_IN', 'COMPLETED'] },
        },
      });
      if (completedCount < minCount) {
        throw new BadRequestException(`报名该活动需要完成至少 ${minCount} 次训练`);
      }
      return;
    }

    throw new BadRequestException('不支持的活动报名门槛');
  }

  private countActiveMemberCards(tenantId: number, userId: number, templateIds?: number[], client: any = this.prisma) {
    return client.memberCard.count({
      where: {
        tenantId,
        userId,
        status: 1,
        OR: [{ expiredAt: null }, { expiredAt: { gt: new Date() } }],
        ...(templateIds?.length ? { templateId: { in: templateIds } } : {}),
      },
    });
  }

  private async assertCapacityAvailable(
    tenantId: number,
    activityId: number,
    maxParticipants?: number | null,
    client: any = this.prisma,
  ) {
    if (!maxParticipants) return;
    const count = await client.activityRegistration.count({
      where: {
        tenantId,
        activityId,
        status: { in: OCCUPIED_REGISTRATION_STATUSES },
      },
    });
    if (count >= maxParticipants) throw new BadRequestException('活动名额已满');
  }

  private async getRegistrationStatsMap(tenantId: number, activityIds: number[]) {
    const map = new Map<number, Record<string, number>>();
    if (!activityIds.length) return map;
    const rows = await (this.prisma as any).activityRegistration.groupBy({
      by: ['activityId', 'status', 'paymentStatus'],
      where: { tenantId, activityId: { in: activityIds } },
      _count: { _all: true },
    });

    for (const row of rows) {
      const activityId = Number(row.activityId);
      const count = Number(row._count?._all || 0);
      const stats = map.get(activityId) || {
        occupied: 0,
        pendingReview: 0,
        approved: 0,
        registered: 0,
        completed: 0,
        cancelled: 0,
        rejected: 0,
        paid: 0,
        unpaid: 0,
      };
      if (OCCUPIED_REGISTRATION_STATUSES.includes(row.status)) stats.occupied += count;
      if (row.status === 'PENDING_REVIEW') stats.pendingReview += count;
      if (row.status === 'APPROVED') stats.approved += count;
      if (row.status === 'REGISTERED') stats.registered += count;
      if (row.status === 'COMPLETED') stats.completed += count;
      if (row.status === 'CANCELLED') stats.cancelled += count;
      if (row.status === 'REJECTED') stats.rejected += count;
      if (row.paymentStatus === 'PAID') stats.paid += count;
      if (row.paymentStatus === 'UNPAID') stats.unpaid += count;
      map.set(activityId, stats);
    }
    return map;
  }

  private mapActivity(
    activity: ActivityWithRegistration,
    options: { includeOwnerStats?: boolean; includeUserState?: boolean } = {},
  ) {
    const registration = activity.registrations?.[0] || null;
    return {
      id: activity.id,
      tenantId: activity.tenantId,
      title: activity.title,
      coverImage: this.uploadService.createResponseSignedUrl(activity.coverImage),
      coverImageRaw: activity.coverImage || '',
      description: activity.description || '',
      startTime: activity.startTime,
      endTime: activity.endTime,
      registrationStartTime: activity.registrationStartTime,
      registrationEndTime: activity.registrationEndTime,
      thresholdType: activity.thresholdType || 'NONE',
      thresholdConfig: this.parseJsonObject(activity.thresholdConfigJson),
      maxParticipants: activity.maxParticipants,
      approvalMode: activity.approvalMode || 'AUTO',
      paymentRequired: Boolean(activity.paymentRequired),
      priceCents: activity.priceCents || 0,
      sortOrder: activity.sortOrder || 0,
      status: activity.status,
      createdAt: activity.createdAt,
      updatedAt: activity.updatedAt,
      ...(options.includeOwnerStats
        ? {
            registrationCount: activity.registrationStats?.occupied ?? activity._count?.registrations ?? 0,
            pendingReviewCount: activity.registrationStats?.pendingReview || 0,
            approvedCount: activity.registrationStats?.approved || 0,
            registeredCount: activity.registrationStats?.registered || 0,
            completedCount: activity.registrationStats?.completed || 0,
            cancelledCount: activity.registrationStats?.cancelled || 0,
            rejectedCount: activity.registrationStats?.rejected || 0,
            paidCount: activity.registrationStats?.paid || 0,
            unpaidCount: activity.registrationStats?.unpaid || 0,
          }
        : {}),
      ...(options.includeUserState
        ? {
            registrationStatus: registration?.status || null,
            paymentStatus: registration?.paymentStatus || null,
            paymentAmountCents: registration?.paymentAmountCents || 0,
            paidAt: registration?.paidAt || null,
            registeredAt: registration?.registeredAt || null,
          }
        : {}),
    };
  }

  private mapRegistration(registration: any) {
    return {
      id: registration.id,
      tenantId: registration.tenantId,
      activityId: registration.activityId,
      userId: registration.userId,
      status: registration.status,
      paymentStatus: registration.paymentStatus,
      paymentAmountCents: registration.paymentAmountCents || 0,
      paidAt: registration.paidAt,
      reviewedAt: registration.reviewedAt,
      reviewedBy: registration.reviewedBy,
      reviewNote: registration.reviewNote,
      registeredAt: registration.registeredAt,
      cancelledAt: registration.cancelledAt,
      user: registration.user
        ? {
            ...registration.user,
            avatar: this.uploadService.createResponseSignedUrl(registration.user.avatar),
          }
        : undefined,
    };
  }

  private parseJsonObject(value?: string | null) {
    if (!value) return {};
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  private parseNumberArray(value: unknown) {
    return Array.isArray(value)
      ? value.map((item) => Number(item)).filter((item) => Number.isInteger(item) && item > 0)
      : [];
  }

  private normalizeText(value?: string | null) {
    const text = value?.trim();
    return text ? text : null;
  }
}
