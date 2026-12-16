import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { RedisService } from '../../common/redis/redis.service';
import { PrismaService } from '../../prisma/prisma.service';
import { UploadService } from '../upload/upload.service';
import {
  CourseGroupRuleStatusValue,
  CourseGroupSessionStatusValue,
  QueryCourseGroupRuleDto,
  QueryCourseGroupSessionDto,
  QueryPlatformCourseGroupReportDto,
  UpdateCourseGroupRuleDto,
  UpsertCourseGroupRuleDto,
} from './dto';

@Injectable()
export class CourseGroupService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CourseGroupService.name);
  private readonly expireScanLockKey = 'lock:course-group-expire-scan';
  private expireTimer?: ReturnType<typeof setInterval>;
  private scanningExpired = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadService: UploadService,
    private readonly redisService: RedisService,
  ) {}

  onModuleInit() {
    if (process.env.COURSE_GROUP_EXPIRE_SCAN_DISABLED === 'true') return;
    const configuredInterval = Number(process.env.COURSE_GROUP_EXPIRE_SCAN_INTERVAL_MS || 60000);
    const intervalMs = Number.isFinite(configuredInterval) ? Math.max(10000, configuredInterval) : 60000;
    this.expireTimer = setInterval(() => {
      void this.scanExpiredPendingSessions().catch((error) => {
        this.logger.warn(`Course group expire scan failed: ${error?.message || error}`);
      });
    }, intervalMs);
    void this.scanExpiredPendingSessions().catch((error) => {
      this.logger.warn(`Course group initial expire scan failed: ${error?.message || error}`);
    });
  }

  onModuleDestroy() {
    if (this.expireTimer) {
      clearInterval(this.expireTimer);
      this.expireTimer = undefined;
    }
  }

  private async isCourseGroupEnabled(tenantId: number, client: any = (this.prisma as any)) {
    const tenant = await client.tenant.findUnique({
      where: { id: tenantId },
      select: { status: true, courseGroupEnabled: true },
    });
    return tenant?.status === 1 && tenant.courseGroupEnabled !== false;
  }

  private async ensureCourseGroupEnabled(tenantId: number, client: any = (this.prisma as any)) {
    if (!(await this.isCourseGroupEnabled(tenantId, client))) {
      throw new BadRequestException('当前店铺未开启课程拼团功能');
    }
  }

  async findOwnerRules(tenantId: number, query: QueryCourseGroupRuleDto = {}) {
    await this.ensureCourseGroupEnabled(tenantId);
    const where: Record<string, unknown> = { tenantId };
    if (query.courseId) where.courseId = query.courseId;
    if (query.status) where.status = query.status;

    const list = await (this.prisma as any).courseGroupRule.findMany({
      where,
      include: { course: { select: { id: true, name: true, price: true, coverImage: true, status: true } } },
      orderBy: { updatedAt: 'desc' },
    });

    return Promise.all(list.map((item: any) => this.mapRuleWithInventory(item)));
  }

  async findOwnerRule(tenantId: number, id: number) {
    await this.ensureCourseGroupEnabled(tenantId);
    const rule = await this.findRuleOrThrow(tenantId, id);
    return this.mapRuleWithInventory(rule);
  }

  async createRule(tenantId: number, dto: UpsertCourseGroupRuleDto) {
    await this.ensureCourseGroupEnabled(tenantId);
    const course = await this.findActiveOwnerCourseOrThrow(tenantId, dto.courseId);
    this.validateRulePayload(dto, course);

    const rule = await (this.prisma as any).courseGroupRule.create({
      data: {
        tenantId,
        courseId: dto.courseId,
        groupPriceCents: dto.groupPriceCents,
        requiredParticipants: dto.requiredParticipants,
        validMinutes: dto.validMinutes,
        maxGroups: dto.maxGroups || null,
        soldGroups: 0,
        status: dto.status || 'ACTIVE',
      },
      include: { course: { select: { id: true, name: true, price: true, coverImage: true, status: true } } },
    });

    return this.mapRuleWithInventory(rule);
  }

  async updateRule(tenantId: number, id: number, dto: UpdateCourseGroupRuleDto) {
    await this.ensureCourseGroupEnabled(tenantId);
    const existing = await this.findRuleOrThrow(tenantId, id);
    const courseId = dto.courseId || existing.courseId;
    const course = await this.findActiveOwnerCourseOrThrow(tenantId, courseId);
    this.validateRulePayload({
      courseId,
      groupPriceCents: dto.groupPriceCents ?? existing.groupPriceCents,
      requiredParticipants: dto.requiredParticipants ?? existing.requiredParticipants,
      validMinutes: dto.validMinutes ?? existing.validMinutes,
      maxGroups: dto.maxGroups ?? existing.maxGroups ?? undefined,
      status: dto.status ?? existing.status,
    }, course);
    if (dto.maxGroups) {
      const inventory = await this.syncRuleInventory(existing);
      if (dto.maxGroups < inventory.soldGroups) {
        throw new BadRequestException(`最大成团数不能小于已成团数 ${inventory.soldGroups}`);
      }
    }

    const rule = await (this.prisma as any).courseGroupRule.update({
      where: { id },
      data: {
        courseId,
        ...(dto.groupPriceCents !== undefined ? { groupPriceCents: dto.groupPriceCents } : {}),
        ...(dto.requiredParticipants !== undefined ? { requiredParticipants: dto.requiredParticipants } : {}),
        ...(dto.validMinutes !== undefined ? { validMinutes: dto.validMinutes } : {}),
        ...(dto.maxGroups !== undefined ? { maxGroups: dto.maxGroups || null } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
      include: { course: { select: { id: true, name: true, price: true, coverImage: true, status: true } } },
    });

    return this.mapRuleWithInventory(rule);
  }

  async updateRuleStatus(tenantId: number, id: number, status: CourseGroupRuleStatusValue) {
    await this.ensureCourseGroupEnabled(tenantId);
    await this.findRuleOrThrow(tenantId, id);
    const rule = await (this.prisma as any).courseGroupRule.update({
      where: { id },
      data: { status },
      include: { course: { select: { id: true, name: true, price: true, coverImage: true, status: true } } },
    });
    return this.mapRuleWithInventory(rule);
  }

  async findPublicCourseRule(tenantId: number, courseId: number) {
    if (!(await this.isCourseGroupEnabled(tenantId))) return null;
    const rule = await (this.prisma as any).courseGroupRule.findFirst({
      where: { tenantId, courseId, status: 'ACTIVE', course: { status: 1 } },
      include: { course: { select: { id: true, name: true, price: true, coverImage: true, status: true } } },
    });
    return rule ? this.mapRuleWithInventory(rule) : null;
  }

  async createSession(tenantId: number, userId: number, courseId: number) {
    const session = await (this.prisma as any).$transaction(async (tx: any) => {
      await this.ensureCourseGroupEnabled(tenantId, tx);
      const rule = await tx.courseGroupRule.findFirst({
        where: { tenantId, courseId, status: 'ACTIVE', course: { status: 1 } },
        include: { course: true },
      });
      if (!rule) throw new NotFoundException('当前课程未开启拼团');

      await this.assertRuleCapacityAvailable(rule, tx);

      const expiresAt = new Date(Date.now() + Number(rule.validMinutes) * 60000);
      const created = await tx.courseGroupSession.create({
        data: {
          tenantId,
          ruleId: rule.id,
          courseId,
          leaderUserId: userId,
          status: 'PENDING',
          requiredParticipantsSnapshot: rule.requiredParticipants,
          groupPriceCentsSnapshot: rule.groupPriceCents,
          courseNameSnapshot: rule.course.name,
          courseCoverSnapshot: rule.course.coverImage,
          expiresAt,
        },
      });

      const participant = await tx.courseGroupParticipant.create({
        data: {
          tenantId,
          sessionId: created.id,
          userId,
          role: 'LEADER',
          status: 'PAID',
          paidAmountCents: rule.groupPriceCents,
          paidAt: new Date(),
        },
      });

      await tx.courseGroupOrder.create({
        data: {
          tenantId,
          sessionId: created.id,
          participantId: participant.id,
          userId,
          courseId,
          orderNo: this.generateOrderNo(userId),
          amountCents: rule.groupPriceCents,
          paymentMode: 'MOCK',
          status: 'PAID',
        },
      });

      return created;
    });

    return this.findUserSession(tenantId, userId, session.id, courseId);
  }

  async joinSession(tenantId: number, userId: number, sessionId: number) {
    await (this.prisma as any).$transaction(async (tx: any) => {
      await this.ensureCourseGroupEnabled(tenantId, tx);
      const session = await tx.courseGroupSession.findFirst({
        where: { id: sessionId, tenantId },
        include: { participants: true, course: true },
      });
      if (!session) throw new NotFoundException('拼团不存在');

      await this.expireSessionIfNeeded(session, tx);
      const current = await tx.courseGroupSession.findUnique({
        where: { id: sessionId },
        include: { participants: true, course: true, rule: true },
      });
      if (!current || current.status !== 'PENDING') {
        throw new BadRequestException('当前拼团不可加入');
      }
      if (current.course?.status !== 1) {
        throw new BadRequestException('课程已下架，不能加入拼团');
      }
      if (await this.refundSessionIfInventorySoldOut(current, tx)) {
        throw new BadRequestException('该课程拼团名额已满');
      }
      if (current.participants.some((item: any) => item.userId === userId && item.status === 'PAID')) {
        throw new BadRequestException('您已参与该拼团');
      }
      await this.assertRuleCapacityAvailable(current.rule, tx);

      const participant = await tx.courseGroupParticipant.create({
        data: {
          tenantId,
          sessionId,
          userId,
          role: 'MEMBER',
          status: 'PAID',
          paidAmountCents: current.groupPriceCentsSnapshot,
          paidAt: new Date(),
        },
      });

      await tx.courseGroupOrder.create({
        data: {
          tenantId,
          sessionId,
          participantId: participant.id,
          userId,
          courseId: current.courseId,
          orderNo: this.generateOrderNo(userId),
          amountCents: current.groupPriceCentsSnapshot,
          paymentMode: 'MOCK',
          status: 'PAID',
        },
      });

      const paidCount = await tx.courseGroupParticipant.count({
        where: { sessionId, status: 'PAID' },
      });
      if (paidCount >= current.requiredParticipantsSnapshot) {
        await this.fulfillSession(current.id, tx);
      }
    });

    return this.findUserSession(tenantId, userId, sessionId);
  }

  async findUserSession(tenantId: number, userId: number, sessionId: number, courseId?: number) {
    const session = await this.findSessionDetail(tenantId, sessionId, courseId);
    await this.expireSessionIfNeeded(session);
    const afterExpire = await this.findSessionDetail(tenantId, sessionId, courseId);
    await this.refundSessionIfInventorySoldOut(afterExpire);
    const refreshed = await this.findSessionDetail(tenantId, sessionId, courseId);
    return this.mapSession(refreshed, { currentUserId: userId });
  }

  async findMySessions(tenantId: number, userId: number) {
    const list = await (this.prisma as any).courseGroupSession.findMany({
      where: { tenantId, participants: { some: { userId } } },
      include: this.sessionInclude(),
      orderBy: { createdAt: 'desc' },
    });
    for (const item of list) {
      await this.expireSessionIfNeeded(item);
      await this.refundSessionIfInventorySoldOut(item);
    }
    const refreshed = await (this.prisma as any).courseGroupSession.findMany({
      where: { tenantId, participants: { some: { userId } } },
      include: this.sessionInclude(),
      orderBy: { createdAt: 'desc' },
    });
    return refreshed.map((item: any) => this.mapSession(item, { currentUserId: userId }));
  }

  async findMyEntitlements(tenantId: number, userId: number, courseId?: number) {
    const list = await (this.prisma as any).courseEntitlement.findMany({
      where: {
        tenantId,
        userId,
        ...(courseId ? { courseId } : {}),
        status: 'ACTIVE',
        remainingUses: { gt: 0 },
      },
      include: {
        course: { select: { id: true, name: true, price: true, coverImage: true, status: true } },
        sourceOrder: {
          include: {
            session: true,
          },
        },
        sourceRedeemOrder: {
          select: { id: true, type: true, createdAt: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return list.map((item: any) => this.mapEntitlement(item));
  }

  async findOwnerSessions(tenantId: number, query: QueryCourseGroupSessionDto = {}) {
    await this.ensureCourseGroupEnabled(tenantId);
    await this.expirePendingSessions(tenantId);
    const where: Record<string, unknown> = { tenantId };
    if (query.courseId) where.courseId = query.courseId;
    if (query.status) where.status = query.status;

    const list = await (this.prisma as any).courseGroupSession.findMany({
      where,
      include: this.sessionInclude(),
      orderBy: { createdAt: 'desc' },
    });

    return list.map((item: any) => this.mapSession(item));
  }

  async findOwnerSession(tenantId: number, sessionId: number) {
    await this.ensureCourseGroupEnabled(tenantId);
    const session = await this.findSessionDetail(tenantId, sessionId);
    await this.expireSessionIfNeeded(session);
    const afterExpire = await this.findSessionDetail(tenantId, sessionId);
    await this.refundSessionIfInventorySoldOut(afterExpire);
    return this.mapSession(await this.findSessionDetail(tenantId, sessionId));
  }

  async cancelSession(tenantId: number, sessionId: number, reason = '商家取消拼团') {
    await this.ensureCourseGroupEnabled(tenantId);
    const session = await this.findSessionDetail(tenantId, sessionId);
    if (!['PENDING', 'FAILED'].includes(session.status)) {
      throw new BadRequestException('当前拼团状态不支持取消');
    }
    await (this.prisma as any).$transaction(async (tx: any) => {
      await this.refundSession(sessionId, 'CANCELLED', reason || '商家取消拼团', tx);
    });
    return this.mapSession(await this.findSessionDetail(tenantId, sessionId));
  }

  async scanExpiredPendingSessions(limit = 100) {
    if (this.scanningExpired) {
      return { scanned: 0, expired: 0, skipped: true };
    }
    this.scanningExpired = true;
    const redisAvailable = await this.redisService.isAvailable();
    const lock = redisAvailable ? await this.redisService.acquireLock(this.expireScanLockKey, 90) : null;
    if (redisAvailable && !lock) {
      this.scanningExpired = false;
      return { scanned: 0, expired: 0, skipped: true };
    }
    try {
      const expired = await (this.prisma as any).courseGroupSession.findMany({
        where: { status: 'PENDING', expiresAt: { lt: new Date() } },
        select: { id: true },
        take: limit,
        orderBy: { expiresAt: 'asc' },
      });
      let expiredCount = 0;
      for (const item of expired) {
        await (this.prisma as any).$transaction(async (tx: any) => {
          const current = await tx.courseGroupSession.findUnique({ where: { id: item.id } });
          if (!current || current.status !== 'PENDING') return;
          await this.refundSession(current.id, 'FAILED', '拼团超时未成团，系统自动退款', tx);
          expiredCount += 1;
        });
      }
      if (expiredCount > 0) {
        this.logger.log(`Expired ${expiredCount} course group session(s)`);
      }
      return { scanned: expired.length, expired: expiredCount, skipped: false };
    } finally {
      await this.redisService.releaseLock(lock);
      this.scanningExpired = false;
    }
  }

  async findPlatformReport(query: QueryPlatformCourseGroupReportDto = {}) {
    await this.scanExpiredPendingSessions();

    const createdAt = this.buildDateRange(query.startDate, query.endDate);
    const baseWhere = {
      ...(query.tenantId ? { tenantId: query.tenantId } : {}),
      ...(createdAt ? { createdAt } : {}),
    };
    const tenantWhere = query.tenantId ? { id: query.tenantId } : {};
    const ruleWhere = { ...(query.tenantId ? { tenantId: query.tenantId } : {}), status: 'ACTIVE' };

    const [
      tenants,
      activeRuleCount,
      enabledTenantCount,
      sessions,
      participants,
      orders,
      entitlementCount,
      rules,
      recentSessions,
    ] = await Promise.all([
      (this.prisma as any).tenant.findMany({
        where: tenantWhere,
        select: { id: true, name: true, courseGroupEnabled: true, status: true },
        orderBy: { createdAt: 'desc' },
      }),
      (this.prisma as any).courseGroupRule.count({ where: ruleWhere }),
      (this.prisma as any).tenant.count({
        where: { ...tenantWhere, status: 1, courseGroupEnabled: true },
      }),
      (this.prisma as any).courseGroupSession.findMany({
        where: baseWhere,
        select: {
          id: true,
          tenantId: true,
          courseId: true,
          status: true,
          requiredParticipantsSnapshot: true,
          groupPriceCentsSnapshot: true,
          courseNameSnapshot: true,
          expiresAt: true,
          succeededAt: true,
          failedAt: true,
          cancelledAt: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      (this.prisma as any).courseGroupParticipant.findMany({
        where: baseWhere,
        select: { tenantId: true, status: true, paidAmountCents: true },
      }),
      (this.prisma as any).courseGroupOrder.findMany({
        where: baseWhere,
        select: { tenantId: true, status: true, amountCents: true },
      }),
      (this.prisma as any).courseEntitlement.count({ where: baseWhere }),
      (this.prisma as any).courseGroupRule.findMany({
        where: ruleWhere,
        select: { tenantId: true },
      }),
      (this.prisma as any).courseGroupSession.findMany({
        where: baseWhere,
        include: {
          participants: { select: { id: true, status: true } },
          tenant: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);

    type TenantStat = {
      tenantId: number;
      tenantName: string;
      courseGroupEnabled: boolean;
      activeRuleCount: number;
      totalSessions: number;
      pendingSessions: number;
      successSessions: number;
      failedSessions: number;
      cancelledSessions: number;
      paidParticipants: number;
      refundedParticipants: number;
      paidAmountCents: number;
      refundedAmountCents: number;
    };
    type TenantReportItem = { id: number; name: string; courseGroupEnabled: boolean; status: number };
    const tenantMap = new Map<number, TenantReportItem>(tenants.map((tenant: any) => [tenant.id, tenant]));
    const tenantStats: TenantStat[] = tenants.map((tenant: any) => ({
      tenantId: tenant.id,
      tenantName: tenant.name,
      courseGroupEnabled: tenant.courseGroupEnabled !== false,
      activeRuleCount: 0,
      totalSessions: 0,
      pendingSessions: 0,
      successSessions: 0,
      failedSessions: 0,
      cancelledSessions: 0,
      paidParticipants: 0,
      refundedParticipants: 0,
      paidAmountCents: 0,
      refundedAmountCents: 0,
    }));
    const statsMap = new Map<number, TenantStat>(tenantStats.map((item) => [item.tenantId, item]));

    for (const rule of rules) {
      const stats = statsMap.get(rule.tenantId);
      if (stats) stats.activeRuleCount += 1;
    }

    for (const session of sessions) {
      const stats = statsMap.get(session.tenantId);
      if (!stats) continue;
      stats.totalSessions += 1;
      if (session.status === 'PENDING') stats.pendingSessions += 1;
      if (session.status === 'SUCCESS') stats.successSessions += 1;
      if (session.status === 'FAILED') stats.failedSessions += 1;
      if (session.status === 'CANCELLED') stats.cancelledSessions += 1;
    }

    for (const participant of participants) {
      const stats = statsMap.get(participant.tenantId);
      if (!stats) continue;
      if (participant.status === 'PAID') stats.paidParticipants += 1;
      if (participant.status === 'REFUNDED') stats.refundedParticipants += 1;
    }

    for (const order of orders) {
      const stats = statsMap.get(order.tenantId);
      if (!stats) continue;
      if (['PAID', 'FULFILLED'].includes(order.status)) stats.paidAmountCents += Number(order.amountCents || 0);
      if (order.status === 'REFUNDED') stats.refundedAmountCents += Number(order.amountCents || 0);
    }

    const summary = {
      activeRuleCount,
      enabledTenantCount,
      totalSessions: sessions.length,
      pendingSessions: sessions.filter((item: any) => item.status === 'PENDING').length,
      successSessions: sessions.filter((item: any) => item.status === 'SUCCESS').length,
      failedSessions: sessions.filter((item: any) => item.status === 'FAILED').length,
      cancelledSessions: sessions.filter((item: any) => item.status === 'CANCELLED').length,
      paidParticipants: participants.filter((item: any) => item.status === 'PAID').length,
      refundedParticipants: participants.filter((item: any) => item.status === 'REFUNDED').length,
      paidAmountCents: orders
        .filter((item: any) => ['PAID', 'FULFILLED'].includes(item.status))
        .reduce((sum: number, item: any) => sum + Number(item.amountCents || 0), 0),
      refundedAmountCents: orders
        .filter((item: any) => item.status === 'REFUNDED')
        .reduce((sum: number, item: any) => sum + Number(item.amountCents || 0), 0),
      entitlementCount,
    };

    return {
      summary,
      tenants: tenantStats,
      recentSessions: recentSessions.map((session: any) => ({
        id: session.id,
        tenantId: session.tenantId,
        tenantName: session.tenant?.name || tenantMap.get(session.tenantId)?.name || '',
        courseId: session.courseId,
        courseName: session.courseNameSnapshot,
        status: session.status,
        paidCount: (session.participants || []).filter((item: any) => item.status === 'PAID').length,
        requiredParticipants: session.requiredParticipantsSnapshot,
        groupPriceCents: session.groupPriceCentsSnapshot,
        expiresAt: session.expiresAt,
        succeededAt: session.succeededAt,
        failedAt: session.failedAt,
        cancelledAt: session.cancelledAt,
        createdAt: session.createdAt,
      })),
    };
  }

  private async findRuleOrThrow(tenantId: number, id: number) {
    const rule = await (this.prisma as any).courseGroupRule.findFirst({
      where: { id, tenantId },
      include: { course: { select: { id: true, name: true, price: true, coverImage: true, status: true } } },
    });
    if (!rule) throw new NotFoundException('拼团规则不存在');
    return rule;
  }

  private buildDateRange(startDate?: string, endDate?: string) {
    if (!startDate && !endDate) return undefined;
    const range: Record<string, Date> = {};
    if (startDate) range.gte = new Date(`${startDate}T00:00:00.000+08:00`);
    if (endDate) range.lte = new Date(`${endDate}T23:59:59.999+08:00`);
    return range;
  }

  private async findActiveOwnerCourseOrThrow(tenantId: number, courseId: number) {
    const course = await (this.prisma as any).course.findFirst({ where: { id: courseId, tenantId } });
    if (!course) throw new NotFoundException('课程不存在');
    if (course.status !== 1) throw new BadRequestException('下架课程不能配置拼团');
    return course;
  }

  private validateRulePayload(dto: UpsertCourseGroupRuleDto, course: any) {
    if (dto.requiredParticipants < 2) throw new BadRequestException('成团人数不能少于 2 人');
    if (dto.validMinutes <= 0) throw new BadRequestException('拼团有效期必须大于 0');
    if (dto.groupPriceCents < 0) throw new BadRequestException('拼团价不能小于 0');
    const coursePriceCents = Math.round(Number(course.price || 0) * 100);
    if (coursePriceCents > 0 && dto.groupPriceCents > coursePriceCents) {
      throw new BadRequestException('拼团价不能高于课程原价');
    }
  }

  private async assertRuleCapacityAvailable(rule: any, tx: any) {
    if (!rule.maxGroups) return;
    const inventory = await this.syncRuleInventory(rule, tx);
    if (inventory.soldGroups >= Number(rule.maxGroups)) {
      throw new BadRequestException('该课程拼团名额已满');
    }
  }

  private async syncRuleInventory(rule: any, client: any = (this.prisma as any)) {
    const successCount = await client.courseGroupSession.count({
      where: { tenantId: rule.tenantId, ruleId: rule.id, status: 'SUCCESS' },
    });
    const storedSoldGroups = Number(rule.soldGroups || 0);
    const soldGroups = Math.max(storedSoldGroups, successCount);

    if (soldGroups > storedSoldGroups && client.courseGroupRule?.updateMany) {
      await client.courseGroupRule.updateMany({
        where: { id: rule.id, soldGroups: { lt: soldGroups } },
        data: { soldGroups },
      });
    }

    return {
      soldGroups,
      successGroupCount: successCount,
      remainingGroups: rule.maxGroups ? Math.max(0, Number(rule.maxGroups) - soldGroups) : null,
      soldOut: Boolean(rule.maxGroups && soldGroups >= Number(rule.maxGroups)),
    };
  }

  private async acquireRuleInventorySlot(rule: any, tx: any) {
    if (!rule?.maxGroups) return true;
    const inventory = await this.syncRuleInventory(rule, tx);
    if (inventory.soldGroups >= Number(rule.maxGroups)) return false;

    const result = await tx.courseGroupRule.updateMany({
      where: { id: rule.id, soldGroups: { lt: Number(rule.maxGroups) } },
      data: { soldGroups: { increment: 1 } },
    });

    return result.count === 1;
  }

  private async findSessionDetail(tenantId: number, sessionId: number, courseId?: number) {
    const session = await (this.prisma as any).courseGroupSession.findFirst({
      where: { id: sessionId, tenantId, ...(courseId ? { courseId } : {}) },
      include: this.sessionInclude(),
    });
    if (!session) throw new NotFoundException('拼团不存在');
    return session;
  }

  private sessionInclude() {
    return {
      rule: true,
      course: { select: { id: true, name: true, price: true, coverImage: true, status: true } },
      leader: { select: { id: true, nickname: true, avatar: true } },
      participants: {
        include: {
          user: { select: { id: true, nickname: true, avatar: true } },
          order: true,
        },
        orderBy: { createdAt: 'asc' },
      },
      orders: true,
    };
  }

  private async expirePendingSessions(tenantId: number) {
    const expired = await (this.prisma as any).courseGroupSession.findMany({
      where: { tenantId, status: 'PENDING', expiresAt: { lt: new Date() } },
    });
    for (const session of expired) {
      await this.expireSessionIfNeeded(session);
    }
  }

  private async expireSessionIfNeeded(session: any, txClient?: any) {
    if (!session || session.status !== 'PENDING') return;
    if (new Date(session.expiresAt).getTime() >= Date.now()) return;
    const client = txClient || (this.prisma as any);
    await this.refundSession(session.id, 'FAILED', '拼团超时未成团，系统自动退款', client);
  }

  private async refundSessionIfInventorySoldOut(session: any, txClient?: any) {
    if (!session || session.status !== 'PENDING' || !session.rule?.maxGroups) return false;
    const client = txClient || (this.prisma as any);
    const inventory = await this.syncRuleInventory(session.rule, client);
    if (!inventory.soldOut) return false;
    await this.refundSession(session.id, 'FAILED', '拼团名额已满，系统自动退款', client);
    return true;
  }

  private async fulfillSession(sessionId: number, tx: any) {
    const session = await tx.courseGroupSession.findUnique({
      where: { id: sessionId },
      include: { rule: true, participants: { include: { order: true } } },
    });
    if (!session || session.status !== 'PENDING') return;

    const stockAcquired = await this.acquireRuleInventorySlot(session.rule, tx);
    if (!stockAcquired) {
      await this.refundSession(sessionId, 'FAILED', '拼团名额已满，系统自动退款', tx);
      return;
    }

    const now = new Date();
    await tx.courseGroupSession.update({
      where: { id: sessionId },
      data: { status: 'SUCCESS', succeededAt: now },
    });

    for (const participant of session.participants.filter((item: any) => item.status === 'PAID')) {
      const order = participant.order;
      if (!order) continue;
      await tx.courseGroupOrder.update({
        where: { id: order.id },
        data: { status: 'FULFILLED', fulfilledAt: now },
      });
      await tx.courseEntitlement.upsert({
        where: { sourceOrderId: order.id },
        create: {
          tenantId: session.tenantId,
          userId: participant.userId,
          courseId: session.courseId,
          sourceType: 'COURSE_GROUP',
          sourceOrderId: order.id,
          remainingUses: 1,
          status: 'ACTIVE',
        },
        update: {},
      });
    }
  }

  private async refundSession(
    sessionId: number,
    status: 'FAILED' | 'CANCELLED',
    reason: string,
    client: any,
  ) {
    const now = new Date();
    const session = await client.courseGroupSession.findUnique({ where: { id: sessionId } });
    if (!session || !['PENDING', 'FAILED', 'CANCELLED'].includes(session.status)) return;

    await client.courseGroupSession.update({
      where: { id: sessionId },
      data: {
        status,
        failedAt: status === 'FAILED' ? now : session.failedAt,
        cancelledAt: status === 'CANCELLED' ? now : session.cancelledAt,
      },
    });

    await client.courseGroupParticipant.updateMany({
      where: { sessionId, status: 'PAID' },
      data: { status: 'REFUNDED', refundedAt: now, refundReason: reason },
    });

    await client.courseGroupOrder.updateMany({
      where: { sessionId, status: { in: ['PAID'] } },
      data: { status: 'REFUNDED', refundedAt: now },
    });
  }

  private async mapRuleWithInventory(rule: any) {
    const inventory = await this.syncRuleInventory(rule);
    return this.mapRule(rule, inventory);
  }

  private mapRule(rule: any, inventory?: any) {
    const coursePrice = Number(rule.course?.price || 0);
    const soldGroups = Number(inventory?.soldGroups ?? rule.soldGroups ?? 0);
    const maxGroups = rule.maxGroups === undefined ? null : rule.maxGroups;
    const remainingGroups = maxGroups ? Math.max(0, Number(maxGroups) - soldGroups) : null;
    return {
      id: rule.id,
      tenantId: rule.tenantId,
      courseId: rule.courseId,
      groupPriceCents: rule.groupPriceCents,
      groupPrice: rule.groupPriceCents / 100,
      requiredParticipants: rule.requiredParticipants,
      validMinutes: rule.validMinutes,
      maxGroups,
      soldGroups,
      successGroupCount: Number(inventory?.successGroupCount ?? soldGroups),
      remainingGroups,
      soldOut: Boolean(maxGroups && remainingGroups === 0),
      status: rule.status,
      createdAt: rule.createdAt,
      updatedAt: rule.updatedAt,
      course: rule.course
        ? {
            ...rule.course,
            price: coursePrice,
            coverImage: this.uploadService.createResponseSignedUrl(rule.course.coverImage),
          }
        : undefined,
    };
  }

  private mapSession(session: any, options: { currentUserId?: number } = {}) {
    const participants = (session.participants || []).map((participant: any) => ({
      id: participant.id,
      userId: participant.userId,
      role: participant.role,
      status: participant.status,
      paidAmountCents: participant.paidAmountCents,
      paidAt: participant.paidAt,
      refundedAt: participant.refundedAt,
      refundReason: participant.refundReason,
      joinedAt: participant.createdAt,
      orderStatus: participant.order?.status || null,
      user: participant.user
        ? {
            id: participant.user.id,
            nickname: participant.user.nickname || '微信用户',
            avatar: this.uploadService.createResponseSignedUrl(participant.user.avatar),
          }
        : null,
    }));
    const paidCount = participants.filter((item: any) => item.status === 'PAID').length;
    const currentParticipant = options.currentUserId
      ? participants.find((item: any) => item.userId === options.currentUserId) || null
      : null;

    return {
      id: session.id,
      tenantId: session.tenantId,
      ruleId: session.ruleId,
      courseId: session.courseId,
      leaderUserId: session.leaderUserId,
      status: session.status,
      requiredParticipants: session.requiredParticipantsSnapshot,
      groupPriceCents: session.groupPriceCentsSnapshot,
      groupPrice: session.groupPriceCentsSnapshot / 100,
      courseName: session.courseNameSnapshot,
      courseCover: this.uploadService.createResponseSignedUrl(session.courseCoverSnapshot),
      expiresAt: session.expiresAt,
      succeededAt: session.succeededAt,
      failedAt: session.failedAt,
      cancelledAt: session.cancelledAt,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
      paidCount,
      remainingCount: Math.max(0, Number(session.requiredParticipantsSnapshot || 0) - paidCount),
      currentUserJoined: Boolean(currentParticipant && currentParticipant.status === 'PAID'),
      currentParticipant,
      leader: session.leader
        ? {
            id: session.leader.id,
            nickname: session.leader.nickname || '微信用户',
            avatar: this.uploadService.createResponseSignedUrl(session.leader.avatar),
          }
        : null,
      course: session.course
        ? {
            ...session.course,
            price: Number(session.course.price || 0),
            coverImage: this.uploadService.createResponseSignedUrl(session.course.coverImage),
          }
        : undefined,
      participants,
    };
  }

  private mapEntitlement(entitlement: any) {
    return {
      id: entitlement.id,
      tenantId: entitlement.tenantId,
      userId: entitlement.userId,
      courseId: entitlement.courseId,
      sourceType: entitlement.sourceType,
      sourceOrderId: entitlement.sourceOrderId,
      sourceRedeemOrderId: entitlement.sourceRedeemOrderId,
      remainingUses: entitlement.remainingUses,
      status: entitlement.status,
      createdAt: entitlement.createdAt,
      updatedAt: entitlement.updatedAt,
      course: entitlement.course
        ? {
            ...entitlement.course,
            price: Number(entitlement.course.price || 0),
            coverImage: this.uploadService.createResponseSignedUrl(entitlement.course.coverImage),
          }
        : null,
      groupSession: entitlement.sourceOrder?.session
        ? {
            id: entitlement.sourceOrder.session.id,
            status: entitlement.sourceOrder.session.status,
            succeededAt: entitlement.sourceOrder.session.succeededAt,
            courseName: entitlement.sourceOrder.session.courseNameSnapshot,
          }
        : null,
      redeemOrder: entitlement.sourceRedeemOrder
        ? {
            id: entitlement.sourceRedeemOrder.id,
            type: entitlement.sourceRedeemOrder.type,
            createdAt: entitlement.sourceRedeemOrder.createdAt,
          }
        : null,
    };
  }

  private generateOrderNo(userId: number) {
    const random = Math.random().toString(36).slice(2, 8).toUpperCase();
    return `CG${Date.now()}${String(userId).padStart(4, '0')}${random}`;
  }
}
