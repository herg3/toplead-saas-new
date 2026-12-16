import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as XLSX from 'xlsx';
import { Response } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { UploadService } from '../upload/upload.service';
import {
  AdjustSalesCoachDto,
  AuditReferralRewardDto,
  CreateCustomerTagDto,
  CreateCustomerFollowUpDto,
  QueryCoachSalesDto,
  QueryCustomerDto,
  QuerySalesGrowthDto,
  SendBirthdayReminderDto,
  UpdateCustomerTagDto,
  UpdateCustomerProfileDto,
  UpsertCoachSalesTargetDto,
} from './dto';

type CardOpeningOptions = {
  salesCoachId?: number | null;
  saleAmount?: unknown;
  saleSource: string;
  openedAt?: Date;
  operatorId?: number | null;
};

type CustomerAccess = 'CURRENT' | 'HISTORICAL';

@Injectable()
export class CustomerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadService: UploadService,
  ) {}

  async assertCoachInTenant(tenantId: number, coachId?: number | null) {
    if (!coachId) return null;
    const coach = await this.db.coach.findFirst({
      where: { id: coachId, tenantId, status: 1 },
      select: { id: true, name: true, userId: true },
    });
    if (!coach) {
      throw new NotFoundException('教练不存在或已离职');
    }
    return coach;
  }

  async recordCardOpening(tenantId: number, userId: number, options: CardOpeningOptions) {
    const openedAt = options.openedAt || new Date();
    const salesCoach = await this.assertCoachInTenant(tenantId, options.salesCoachId);
    const user = await this.findTenantUser(tenantId, userId);

    const existing = await this.db.customerProfile.findUnique({
      where: { tenantId_userId: { tenantId, userId } },
    });

    const nextResponsibleCoachId = existing?.responsibleCoachId ?? salesCoach?.id ?? null;
    const profile = existing
      ? await this.db.customerProfile.update({
          where: { id: existing.id },
          data: {
            firstCardOpenedAt: existing.firstCardOpenedAt || openedAt,
            lastCardOpenedAt: openedAt,
            responsibleCoachId: nextResponsibleCoachId,
          },
        })
      : await this.db.customerProfile.create({
          data: {
            tenantId,
            userId: user.id,
            responsibleCoachId: nextResponsibleCoachId,
            firstCardOpenedAt: openedAt,
            lastCardOpenedAt: openedAt,
          },
        });

    if (salesCoach && !existing?.responsibleCoachId) {
      await this.ensureOpenAssignment(tenantId, userId, salesCoach.id, options.operatorId || null, '开卡自动分配负责教练');
    }

    return profile;
  }

  async syncCardSaleEarningForCard(tenantId: number, memberCardId: number) {
    const card = await this.db.memberCard.findFirst({
      where: { id: memberCardId, tenantId },
      include: {
        template: { select: { name: true, price: true, commissionMode: true, commissionRate: true, commissionAmount: true } },
        salesCoach: { select: { id: true, name: true, commissionRate: true } },
      },
    });

    if (!card) {
      throw new NotFoundException('会员卡不存在');
    }

    const existing = await this.db.coachEarning.findFirst({
      where: { memberCardId: card.id, type: 'card_sale' },
    });

    const shouldRemove =
      !card.salesCoachId ||
      !card.salesCoach ||
      card.status === 3 ||
      !!card.refundedAt ||
      !!card.voidedAt;

    if (shouldRemove) {
      if (existing?.status === 2) {
        throw new BadRequestException('该会员卡销售佣金已提现，不能移除销售归属');
      }
      if (existing) {
        await this.db.coachEarning.delete({ where: { id: existing.id } });
      }
      return null;
    }

    const saleAmount = this.moneyToNumber(card.saleAmount ?? card.template?.price);
    const commissionAmount = this.calculateCardSaleCommission(
      saleAmount,
      card.template,
      card.salesCoach.commissionRate,
    );

    if (commissionAmount <= 0) {
      if (existing?.status === 2) {
        throw new BadRequestException('该会员卡销售佣金已提现，不能调整为零佣金');
      }
      if (existing) {
        await this.db.coachEarning.delete({ where: { id: existing.id } });
      }
      return null;
    }

    if (
      existing?.status === 2 &&
      (existing.coachId !== card.salesCoach.id || this.moneyToNumber(existing.amount) !== commissionAmount)
    ) {
      throw new BadRequestException('该会员卡销售佣金已提现，不能调整销售归属或佣金金额');
    }
    if (existing?.status === 2) {
      return existing;
    }

    const data = {
      coachId: card.salesCoach.id,
      memberCardId: card.id,
      amount: new Prisma.Decimal(commissionAmount.toFixed(2)),
      type: 'card_sale',
      description: `开卡销售佣金：${card.template?.name || '会员卡'} ${card.cardNo}`,
      status: 1,
      settledAt: card.soldAt || card.createdAt || new Date(),
    };

    return existing
      ? this.db.coachEarning.update({ where: { id: existing.id }, data })
      : this.db.coachEarning.create({ data });
  }

  async findOwnerCustomers(tenantId: number, query: QueryCustomerDto = {}) {
    const page = Math.max(1, Number(query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 20));
    const where: Record<string, unknown> = { tenantId };

    if (query.responsibleCoachId !== undefined) {
      where.responsibleCoachId = query.responsibleCoachId;
    }
    if (query.riskStatus?.trim()) {
      where.riskStatus = query.riskStatus.trim();
    }
    if (query.keyword?.trim()) {
      where.user = {
        OR: [
          { nickname: { contains: query.keyword.trim() } },
          { phone: { contains: query.keyword.trim() } },
        ],
      };
    }

    const needsRuntimeFilter = !!query.birthdayDays || !!query.tag?.trim() || !!query.segment?.trim() || !!query.tagId;
    const [profiles, totalCount] = await Promise.all([
      this.db.customerProfile.findMany({
        where,
        include: this.profileSummaryInclude(tenantId),
        orderBy: [{ updatedAt: 'desc' }],
        skip: needsRuntimeFilter ? undefined : (page - 1) * pageSize,
        take: needsRuntimeFilter ? undefined : pageSize,
      }),
      needsRuntimeFilter ? Promise.resolve(0) : this.db.customerProfile.count({ where }),
    ]);

    const summaries = await Promise.all(profiles.map((item: any) => this.mapProfileSummary(item)));
    const filtered = needsRuntimeFilter
      ? summaries
          .filter((item: any) => !query.birthdayDays || this.isBirthdayWithinDays(item.birthday, Number(query.birthdayDays)))
          .filter((item: any) => this.matchesCustomerTag(item, query.tag))
          .filter((item: any) => this.matchesCustomerSegment(item, query.segment))
          .filter((item: any) => !query.tagId || (item.tags || []).some((tag: any) => tag.id === Number(query.tagId)))
      : summaries;
    const paged = needsRuntimeFilter ? filtered.slice((page - 1) * pageSize, page * pageSize) : filtered;
    const total = needsRuntimeFilter ? filtered.length : totalCount;

    return {
      list: paged,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async findOwnerCustomerDetail(tenantId: number, userId: number) {
    const profile = await this.getOrCreateProfile(tenantId, userId);
    return this.mapCustomerDetail(profile, 'CURRENT');
  }

  async updateOwnerProfile(
    tenantId: number,
    userId: number,
    operatorId: number | null,
    dto: UpdateCustomerProfileDto,
  ) {
    const profile = await this.getOrCreateProfile(tenantId, userId);
    const data = this.pickProfileUpdate(dto, 'OWNER');
    const updated = await this.db.customerProfile.update({
      where: { id: profile.id },
      data,
      include: this.profileDetailInclude(tenantId),
    });
    await this.createAudit(tenantId, userId, operatorId, 'PROFILE_UPDATE', profile, data);
    return this.mapCustomerDetail(updated, 'CURRENT');
  }

  async transferCustomerCoach(
    tenantId: number,
    userId: number,
    coachId: number,
    operatorId: number | null,
    reason: string,
  ) {
    if (!reason?.trim()) {
      throw new BadRequestException('请填写转交原因');
    }
    const coach = await this.assertCoachInTenant(tenantId, coachId);
    const profile = await this.getOrCreateProfile(tenantId, userId);
    if (profile.responsibleCoachId === coach.id) {
      throw new BadRequestException('该顾客当前已归属该教练');
    }

    const now = new Date();
    await this.db.$transaction(async (tx: any) => {
      await tx.customerCoachAssignment.updateMany({
        where: { tenantId, userId, endedAt: null },
        data: { endedAt: now, endedBy: operatorId || null },
      });
      await tx.customerCoachAssignment.create({
        data: {
          tenantId,
          userId,
          coachId: coach.id,
          assignedBy: operatorId || null,
          reason: reason.trim(),
          startedAt: now,
        },
      });
      await tx.customerProfile.update({
        where: { id: profile.id },
        data: { responsibleCoachId: coach.id },
      });
      await tx.customerProfileAudit.create({
        data: {
          tenantId,
          userId,
          operatorId: operatorId || null,
          action: 'TRANSFER_COACH',
          beforeJson: this.safeJson({ responsibleCoachId: profile.responsibleCoachId }),
          afterJson: this.safeJson({ responsibleCoachId: coach.id, reason: reason.trim() }),
        },
      });
    });

    return this.findOwnerCustomerDetail(tenantId, userId);
  }

  async adjustSalesCoach(tenantId: number, userId: number, operatorId: number | null, dto: AdjustSalesCoachDto) {
    const card = await this.db.memberCard.findFirst({
      where: { id: dto.memberCardId, tenantId, userId },
      include: { salesCoach: { select: { id: true, name: true } } },
    });
    if (!card) {
      throw new NotFoundException('会员卡不存在');
    }
    const coach = await this.assertCoachInTenant(tenantId, dto.salesCoachId ?? null);
    const existingEarning = await this.db.coachEarning.findFirst({
      where: { memberCardId: card.id, type: 'card_sale' },
    });
    if (existingEarning?.status === 2 && card.salesCoachId !== (coach?.id ?? null)) {
      throw new BadRequestException('该会员卡销售佣金已提现，不能调整销售归属');
    }

    const updated = await this.db.memberCard.update({
      where: { id: card.id },
      data: { salesCoachId: coach?.id ?? null },
      include: {
        template: true,
        salesCoach: { select: { id: true, name: true } },
      },
    });
    await this.syncCardSaleEarningForCard(tenantId, updated.id);
    await this.createAudit(tenantId, userId, operatorId, 'SALES_COACH_ADJUST', {
      memberCardId: card.id,
      salesCoachId: card.salesCoachId,
    }, {
      memberCardId: card.id,
      salesCoachId: coach?.id ?? null,
      reason: dto.reason || '',
    });
    return this.mapCard(updated);
  }

  async getAssignments(tenantId: number, userId: number) {
    await this.findTenantUser(tenantId, userId);
    const list = await this.db.customerCoachAssignment.findMany({
      where: { tenantId, userId },
      include: { coach: { select: { id: true, name: true, avatar: true } } },
      orderBy: [{ startedAt: 'desc' }],
    });
    return list.map((item: any) => ({
      id: item.id,
      coachId: item.coachId,
      coachName: item.coach?.name || '',
      coachAvatar: this.uploadService.createResponseSignedUrl(item.coach?.avatar),
      startedAt: item.startedAt,
      endedAt: item.endedAt,
      reason: item.reason || '',
      active: !item.endedAt,
    }));
  }

  async findCoachCustomers(tenantId: number, coachUserId: number, query: QueryCustomerDto = {}) {
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    return this.findOwnerCustomers(tenantId, {
      ...query,
      responsibleCoachId: coach.id,
    });
  }

  async findHistoricalCoachCustomers(tenantId: number, coachUserId: number, query: QueryCustomerDto = {}) {
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    const page = Math.max(1, Number(query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 20));
    const keyword = query.keyword?.trim().toLowerCase();

    const assignments = await this.db.customerCoachAssignment.findMany({
      where: {
        tenantId,
        coachId: coach.id,
        endedAt: { not: null },
      },
      include: {
        user: {
          select: { id: true, phone: true, nickname: true, avatar: true, gender: true, birthday: true },
        },
      },
      orderBy: [{ endedAt: 'desc' }, { createdAt: 'desc' }],
    });

    const latestAssignments: any[] = [];
    const seenUserIds = new Set<number>();
    assignments.forEach((assignment: any) => {
      if (seenUserIds.has(assignment.userId)) return;
      if (keyword) {
        const nickname = String(assignment.user?.nickname || '').toLowerCase();
        const phone = String(assignment.user?.phone || '').toLowerCase();
        if (!nickname.includes(keyword) && !phone.includes(keyword)) return;
      }
      latestAssignments.push(assignment);
      seenUserIds.add(assignment.userId);
    });

    if (!latestAssignments.length) {
      return {
        items: [],
        total: 0,
        page,
        pageSize,
        totalPages: 1,
      };
    }

    const profiles = await this.db.customerProfile.findMany({
      where: {
        tenantId,
        userId: { in: latestAssignments.map((item) => item.userId) },
      },
      include: this.profileSummaryInclude(tenantId),
    });
    const profileByUserId = new Map<number, any>();
    profiles.forEach((profile: any) => profileByUserId.set(profile.userId, profile));

    const rows = latestAssignments
      .map((assignment) => ({ assignment, profile: profileByUserId.get(assignment.userId) }))
      .filter((item) => item.profile && item.profile.responsibleCoachId !== coach.id);

    const total = rows.length;
    const paged = rows.slice((page - 1) * pageSize, page * pageSize);
    const items = await Promise.all(
      paged.map(async ({ assignment, profile }) => ({
        ...(await this.mapProfileSummary(profile)),
        historicalAssignment: {
          id: assignment.id,
          startedAt: assignment.startedAt,
          endedAt: assignment.endedAt,
          reason: assignment.reason || '',
        },
      })),
    );

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async findCoachCustomerDetail(
    tenantId: number,
    coachUserId: number,
    studentUserId: number,
    historicalOnly: boolean,
  ) {
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    const access = await this.resolveCoachCustomerAccess(tenantId, coach.id, studentUserId);
    if (!access) {
      throw new ForbiddenException('无权查看该顾客档案');
    }
    if (historicalOnly && access !== 'HISTORICAL') {
      throw new BadRequestException('该顾客仍由当前教练负责，请从当前顾客入口查看');
    }
    const profile = await this.getOrCreateProfile(tenantId, studentUserId);
    return this.mapCustomerDetail(profile, access);
  }

  async updateCoachProfile(
    tenantId: number,
    coachUserId: number,
    studentUserId: number,
    dto: UpdateCustomerProfileDto,
  ) {
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    const profile = await this.getOrCreateProfile(tenantId, studentUserId);
    if (profile.responsibleCoachId !== coach.id) {
      throw new ForbiddenException('仅当前负责教练可维护顾客档案');
    }
    const data = this.pickProfileUpdate(dto, 'COACH');
    const updated = await this.db.customerProfile.update({
      where: { id: profile.id },
      data,
      include: this.profileDetailInclude(tenantId),
    });
    return this.mapCustomerDetail(updated, 'CURRENT');
  }

  async createCoachFollowUp(tenantId: number, coachUserId: number, dto: CreateCustomerFollowUpDto) {
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    const profile = await this.getOrCreateProfile(tenantId, dto.studentUserId);
    if (profile.responsibleCoachId !== coach.id) {
      throw new ForbiddenException('仅当前负责教练可新增跟进');
    }
    const followUp = await this.db.studentFollowUp.create({
      data: {
        tenantId,
        coachId: coach.id,
        studentUserId: dto.studentUserId,
        content: dto.content,
        nextFollowDate: dto.nextFollowDate ? new Date(dto.nextFollowDate) : null,
      },
    });
    await this.db.customerProfile.update({
      where: { id: profile.id },
      data: {
        lastFollowUpAt: followUp.createdAt,
        nextFollowDate: dto.nextFollowDate ? new Date(dto.nextFollowDate) : profile.nextFollowDate,
      },
    });
    return followUp;
  }

  async getCoachReminders(tenantId: number, coachUserId: number) {
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    const profiles = await this.db.customerProfile.findMany({
      where: { tenantId, responsibleCoachId: coach.id },
      include: this.profileSummaryInclude(tenantId),
      orderBy: [{ updatedAt: 'desc' }],
    });
    const summaries = await Promise.all(profiles.map((item: any) => this.mapProfileSummary(item)));
    const birthday = summaries.filter((item) => item.birthdayInDays !== null && item.birthdayInDays <= 7);
    const expiring = summaries.filter((item) => item.riskFlags.includes('CARD_EXPIRING'));
    const lowTimes = summaries.filter((item) => item.riskFlags.includes('LOW_REMAINING_TIMES'));
    const inactive = summaries.filter((item) => item.riskFlags.includes('INACTIVE_14_DAYS'));
    const followDue = summaries.filter((item) => item.riskFlags.includes('FOLLOW_UP_DUE'));

    return {
      birthday,
      expiring,
      lowTimes,
      inactive,
      followDue,
      total: birthday.length + expiring.length + lowTimes.length + inactive.length + followDue.length,
    };
  }

  async getMyCoachSalesSummary(tenantId: number, coachUserId: number, query: QueryCoachSalesDto = {}) {
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    const result = await this.getCoachSalesStats(tenantId, { ...query, coachId: coach.id });
    return result.list[0] || {
      coachId: coach.id,
      coachName: coach.name,
      coachAvatar: this.uploadService.createResponseSignedUrl(coach.avatar),
      saleAmount: 0,
      cardCount: 0,
      customerCount: 0,
      newCustomerCount: 0,
      renewalCount: 0,
      averageOrderAmount: 0,
      refundOrVoidCount: 0,
      responsibleCustomerCount: 0,
      churnedCustomerCount: 0,
      riskCustomerCount: 0,
      churnRate: 0,
    };
  }

  async getCoachSalesStats(tenantId: number, query: QueryCoachSalesDto = {}) {
    const dateWhere = this.createSoldAtWhere(query);
    const coaches = await this.db.coach.findMany({
      where: {
        tenantId,
        status: 1,
        ...(query.coachId ? { id: query.coachId } : {}),
      },
      select: { id: true, name: true, avatar: true },
      orderBy: { createdAt: 'desc' },
    });
    const cards = await this.db.memberCard.findMany({
      where: {
        tenantId,
        ...dateWhere,
      },
      include: { template: true },
    });
    const profiles = await this.db.customerProfile.findMany({
      where: {
        tenantId,
        ...(query.coachId ? { responsibleCoachId: query.coachId } : {}),
      },
    });
    const profileStats = await Promise.all(profiles.map((profile: any) => this.calculateProfileRisk(profile)));
    const riskByCoach = new Map<number, { total: number; churned: number; risk: number }>();
    profileStats.forEach((item) => {
      if (!item.profile.responsibleCoachId) return;
      const current = riskByCoach.get(item.profile.responsibleCoachId) || { total: 0, churned: 0, risk: 0 };
      current.total += 1;
      if (item.churned) current.churned += 1;
      if (item.riskFlags.length) current.risk += 1;
      riskByCoach.set(item.profile.responsibleCoachId, current);
    });

    const stats = coaches.map((coach: any) => {
      const coachCards = cards.filter((card: any) => card.salesCoachId === coach.id);
      const activeCards = coachCards.filter((card: any) => card.status !== 3);
      const saleAmount = activeCards.reduce((sum: number, card: any) => sum + this.moneyToNumber(card.saleAmount ?? card.template?.price), 0);
      const refundOrVoidCount = coachCards.filter((card: any) => card.status === 3 || card.refundedAt || card.voidedAt).length;
      const uniqueUsers = new Set(coachCards.map((card: any) => card.userId));
      const newCustomerCount = this.countNewCustomers(cards, coach.id);
      const renewalCount = Math.max(0, activeCards.length - newCustomerCount);
      const risk = riskByCoach.get(coach.id) || { total: 0, churned: 0, risk: 0 };
      return {
        coachId: coach.id,
        coachName: coach.name,
        coachAvatar: this.uploadService.createResponseSignedUrl(coach.avatar),
        saleAmount,
        cardCount: activeCards.length,
        customerCount: uniqueUsers.size,
        newCustomerCount,
        renewalCount,
        averageOrderAmount: activeCards.length ? Number((saleAmount / activeCards.length).toFixed(2)) : 0,
        refundOrVoidCount,
        responsibleCustomerCount: risk.total,
        churnedCustomerCount: risk.churned,
        riskCustomerCount: risk.risk,
        churnRate: risk.total ? Number((risk.churned / risk.total).toFixed(4)) : 0,
      };
    });

    const unassignedCards = cards.filter((card: any) => !card.salesCoachId);
    return {
      list: stats,
      unassigned: {
        cardCount: unassignedCards.length,
        saleAmount: unassignedCards
          .filter((card: any) => card.status !== 3)
          .reduce((sum: number, card: any) => sum + this.moneyToNumber(card.saleAmount ?? card.template?.price), 0),
      },
    };
  }

  async getCoachSalesCards(tenantId: number, query: QueryCoachSalesDto = {}, unassignedOnly = false) {
    const page = Math.max(1, Number(query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 20));
    const where: Record<string, unknown> = {
      tenantId,
      ...this.createSoldAtWhere(query),
    };
    if (unassignedOnly) {
      where.salesCoachId = null;
    } else if (query.coachId) {
      where.salesCoachId = query.coachId;
    }
    const [cards, total] = await Promise.all([
      this.db.memberCard.findMany({
        where,
        include: {
          template: true,
          user: { select: { id: true, nickname: true, phone: true, avatar: true } },
          salesCoach: { select: { id: true, name: true } },
        },
        orderBy: [{ soldAt: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.db.memberCard.count({ where }),
    ]);
    return {
      list: cards.map((card: any) => this.mapCard(card)),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async findCustomerTags(tenantId: number) {
    const tags = await this.db.customerTag.findMany({
      where: { tenantId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return tags.map((tag: any) => this.mapCustomerTag(tag));
  }

  async createCustomerTag(tenantId: number, dto: CreateCustomerTagDto) {
    const name = dto.name?.trim();
    if (!name) {
      throw new BadRequestException('标签名不能为空');
    }
    try {
      const tag = await this.db.customerTag.create({
        data: {
          tenantId,
          name,
          groupName: this.normalizeText(dto.groupName),
          color: this.normalizeText(dto.color),
          description: this.normalizeText(dto.description),
          sortOrder: Number(dto.sortOrder) || 0,
          status: 1,
        },
      });
      return this.mapCustomerTag(tag);
    } catch (error) {
      throw new ConflictException('标签名已存在');
    }
  }

  async updateCustomerTag(tenantId: number, id: number, dto: UpdateCustomerTagDto) {
    const existing = await this.db.customerTag.findFirst({ where: { id, tenantId } });
    if (!existing) {
      throw new NotFoundException('标签不存在');
    }
    const tag = await this.db.customerTag.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name.trim() }),
        ...(dto.groupName !== undefined && { groupName: this.normalizeText(dto.groupName) }),
        ...(dto.color !== undefined && { color: this.normalizeText(dto.color) }),
        ...(dto.description !== undefined && { description: this.normalizeText(dto.description) }),
        ...(dto.sortOrder !== undefined && { sortOrder: Number(dto.sortOrder) || 0 }),
        ...(dto.status !== undefined && { status: Number(dto.status) }),
      },
    });
    return this.mapCustomerTag(tag);
  }

  async assignCustomerTags(tenantId: number, userId: number, operatorId: number | null, tagIds: number[]) {
    await this.getOrCreateProfile(tenantId, userId);
    const uniqueTagIds = Array.from(new Set((tagIds || []).map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)));
    const tags = uniqueTagIds.length
      ? await this.db.customerTag.findMany({ where: { tenantId, id: { in: uniqueTagIds }, status: 1 } })
      : [];
    if (tags.length !== uniqueTagIds.length) {
      throw new BadRequestException('存在无效或停用的标签');
    }
    await this.db.$transaction(async (tx: any) => {
      await tx.customerTagAssignment.deleteMany({ where: { tenantId, userId } });
      if (uniqueTagIds.length) {
        await tx.customerTagAssignment.createMany({
          data: uniqueTagIds.map((tagId) => ({
            tenantId,
            userId,
            tagId,
            assignedBy: operatorId || null,
          })),
          skipDuplicates: true,
        });
      }
      await tx.customerProfileAudit.create({
        data: {
          tenantId,
          userId,
          operatorId: operatorId || null,
          action: 'CUSTOMER_TAG_ASSIGN',
          beforeJson: null,
          afterJson: this.safeJson({ tagIds: uniqueTagIds }),
        },
      });
    });
    return this.findOwnerCustomerDetail(tenantId, userId);
  }

  async getCoachSalesTargets(tenantId: number, query: QuerySalesGrowthDto = {}) {
    const month = this.normalizeMonth(query.month);
    const targets = await this.db.coachSalesTarget.findMany({
      where: { tenantId, month, ...(query.coachId ? { coachId: query.coachId } : {}) },
      include: { coach: { select: { id: true, name: true, avatar: true } } },
      orderBy: [{ coachId: 'asc' }],
    });
    return {
      month,
      list: targets.map((target: any) => this.mapSalesTarget(target)),
    };
  }

  async upsertCoachSalesTarget(tenantId: number, operatorId: number | null, dto: UpsertCoachSalesTargetDto) {
    await this.assertCoachInTenant(tenantId, dto.coachId);
    const month = this.normalizeMonth(dto.month);
    const target = await this.db.coachSalesTarget.upsert({
      where: { tenantId_coachId_month: { tenantId, coachId: dto.coachId, month } },
      update: {
        targetAmount: new Prisma.Decimal(this.roundMoney(Number(dto.targetAmount) || 0).toFixed(2)),
        targetCardCount: Number(dto.targetCardCount) || 0,
        targetNewCustomerCount: Number(dto.targetNewCustomerCount) || 0,
        updatedBy: operatorId || null,
      },
      create: {
        tenantId,
        coachId: dto.coachId,
        month,
        targetAmount: new Prisma.Decimal(this.roundMoney(Number(dto.targetAmount) || 0).toFixed(2)),
        targetCardCount: Number(dto.targetCardCount) || 0,
        targetNewCustomerCount: Number(dto.targetNewCustomerCount) || 0,
        createdBy: operatorId || null,
        updatedBy: operatorId || null,
      },
      include: { coach: { select: { id: true, name: true, avatar: true } } },
    });
    return this.mapSalesTarget(target);
  }

  async getCoachSalesLeaderboard(tenantId: number, query: QuerySalesGrowthDto = {}) {
    const month = this.normalizeMonth(query.month);
    const dateRange = this.monthDateRange(month);
    const stats = await this.getCoachSalesStats(tenantId, {
      ...query,
      startDate: dateRange.startDate,
      endDate: dateRange.endDate,
    });
    const targetMap = await this.getSalesTargetMap(tenantId, month);
    const list = stats.list
      .map((item: any) => this.enrichSalesWithTarget(item, targetMap.get(item.coachId), month))
      .sort((a: any, b: any) => b.saleAmount - a.saleAmount)
      .map((item: any, index: number) => ({ ...item, rank: index + 1 }));
    return {
      month,
      list,
      unassigned: stats.unassigned,
    };
  }

  async getCoachSalesTrend(tenantId: number, query: QuerySalesGrowthDto = {}) {
    const month = this.normalizeMonth(query.month);
    const months = this.recentMonths(month, 6);
    const list: Array<{
      month: string;
      saleAmount: number;
      cardCount: number;
      newCustomerCount: number;
      renewalCount: number;
    }> = [];
    for (const itemMonth of months) {
      const range = this.monthDateRange(itemMonth);
      const stats = await this.getCoachSalesStats(tenantId, {
        ...query,
        startDate: range.startDate,
        endDate: range.endDate,
      });
      const total = stats.list.reduce(
        (sum: any, item: any) => ({
          saleAmount: sum.saleAmount + item.saleAmount,
          cardCount: sum.cardCount + item.cardCount,
          newCustomerCount: sum.newCustomerCount + item.newCustomerCount,
          renewalCount: sum.renewalCount + item.renewalCount,
        }),
        { saleAmount: 0, cardCount: 0, newCustomerCount: 0, renewalCount: 0 },
      );
      list.push({ month: itemMonth, ...total });
    }
    return {
      month,
      list: list.map((item, index) => ({
        ...item,
        saleAmountMoM: index === 0 ? null : this.calcRateChange(item.saleAmount, list[index - 1].saleAmount),
        cardCountMoM: index === 0 ? null : this.calcRateChange(item.cardCount, list[index - 1].cardCount),
      })),
    };
  }

  async getCoachSalesShareStats(tenantId: number, query: QueryCoachSalesDto = {}) {
    const createdAt: Record<string, Date> = {};
    if (query.startDate) {
      createdAt.gte = new Date(query.startDate);
    }
    if (query.endDate) {
      const end = new Date(query.endDate);
      end.setHours(23, 59, 59, 999);
      createdAt.lte = end;
    }
    const eventWhere = Object.keys(createdAt).length ? { createdAt } : {};
    const linkWhere = {
      tenantId,
      ...(query.coachId ? { coachId: query.coachId } : {}),
    };
    const [links, shares, coaches, templates] = await Promise.all([
      this.db.coachCardSaleLink.findMany({
        where: linkWhere,
        orderBy: { createdAt: 'desc' },
      }),
      this.db.coachCardSaleShare.findMany({
        where: {
          tenantId,
          ...(query.coachId ? { coachId: query.coachId } : {}),
          ...eventWhere,
        },
      }),
      this.db.coach.findMany({
        where: { tenantId, ...(query.coachId ? { id: query.coachId } : {}) },
        select: { id: true, name: true },
      }),
      this.db.cardTemplate.findMany({
        where: { tenantId },
        select: { id: true, name: true, price: true },
      }),
    ]);
    const coachMap = new Map<number, any>(coaches.map((coach: any) => [coach.id, coach]));
    const templateMap = new Map<number, any>(templates.map((template: any) => [template.id, template]));
    const eventMap = new Map<number, { shareCount: number; openCount: number; soldCount: number }>();
    const totals = { shareCount: 0, openCount: 0, soldCount: 0 };
    shares.forEach((event: any) => {
      if (!event.saleLinkId) return;
      const current = eventMap.get(event.saleLinkId) || { shareCount: 0, openCount: 0, soldCount: 0 };
      if (event.eventType === 'SHARE') {
        current.shareCount += 1;
        totals.shareCount += 1;
      } else if (event.eventType === 'OPEN') {
        current.openCount += 1;
        totals.openCount += 1;
      } else if (event.eventType === 'SOLD') {
        current.soldCount += 1;
        totals.soldCount += 1;
      }
      eventMap.set(event.saleLinkId, current);
    });
    return {
      total: links.length,
      totals,
      list: links.map((link: any) => {
        const event = eventMap.get(link.id) || { shareCount: 0, openCount: 0, soldCount: 0 };
        const template = templateMap.get(link.templateId);
        return {
          id: link.id,
          coachId: link.coachId,
          coachName: coachMap.get(link.coachId)?.name || '',
          templateId: link.templateId,
          templateName: template?.name || '',
          templatePrice: template ? this.moneyToNumber(template.price) : null,
          saleCode: link.code,
          status: link.status,
          clickCount: Number(link.clickCount || 0),
          orderCount: Number(link.orderCount || 0),
          dealAmount: this.moneyToNumber(link.dealAmount),
          ...event,
          conversionRate: event.openCount ? Number((event.soldCount / event.openCount).toFixed(4)) : 0,
          lastClickedAt: link.lastClickedAt,
          lastSoldAt: link.lastSoldAt,
          createdAt: link.createdAt,
        };
      }),
    };
  }

  async getMyCoachSalesGrowth(tenantId: number, coachUserId: number, query: QuerySalesGrowthDto = {}) {
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    const leaderboard = await this.getCoachSalesLeaderboard(tenantId, { ...query, coachId: undefined });
    const own = leaderboard.list.find((item: any) => item.coachId === coach.id) || {
      coachId: coach.id,
      coachName: coach.name,
      saleAmount: 0,
      cardCount: 0,
      newCustomerCount: 0,
      target: null,
      completionRate: 0,
      rank: null,
    };
    const trend = await this.getCoachSalesTrend(tenantId, { ...query, coachId: coach.id });
    return {
      month: leaderboard.month,
      summary: own,
      trend: trend.list,
    };
  }

  async getReferralRewards(tenantId: number, query: QueryCoachSalesDto = {}) {
    const page = Math.max(1, Number(query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 20));
    const where = { tenantId, ...(query.coachId ? { coachId: query.coachId } : {}) };
    const [list, total] = await Promise.all([
      this.db.coachReferralReward.findMany({
        where,
        include: { coach: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.db.coachReferralReward.count({ where }),
    ]);
    return {
      list: list.map((item: any) => this.mapReferralReward(item)),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async getMyReferralRewards(tenantId: number, coachUserId: number, query: QueryCoachSalesDto = {}) {
    const coach = await this.getCurrentCoach(tenantId, coachUserId);
    return this.getReferralRewards(tenantId, { ...query, coachId: coach.id });
  }

  async auditReferralReward(tenantId: number, id: number, operatorId: number | null, dto: AuditReferralRewardDto) {
    const reward = await this.db.coachReferralReward.findFirst({ where: { id, tenantId } });
    if (!reward) {
      throw new NotFoundException('裂变奖励记录不存在');
    }
    const statusMap: Record<string, string> = {
      APPROVE: 'APPROVED',
      REJECT: 'REJECTED',
      SETTLE: 'SETTLED',
    };
    if ((dto.action === 'APPROVE' || dto.action === 'REJECT') && reward.status !== 'PENDING') {
      throw new BadRequestException('只有待审核的裂变奖励可以审核');
    }
    if (dto.action === 'SETTLE' && reward.status !== 'APPROVED') {
      throw new BadRequestException('只有已通过的裂变奖励可以标记为已结算');
    }
    const updated = await this.db.coachReferralReward.update({
      where: { id },
      data: {
        status: statusMap[dto.action],
        rewardAmount: dto.rewardAmount !== undefined ? new Prisma.Decimal(this.roundMoney(dto.rewardAmount).toFixed(2)) : reward.rewardAmount,
        reason: dto.reason || reward.reason,
        auditedBy: operatorId || null,
        auditedAt: new Date(),
      },
      include: { coach: { select: { id: true, name: true } } },
    });
    return this.mapReferralReward(updated);
  }

  async createBirthdayReminderSendLogs(tenantId: number, dto: SendBirthdayReminderDto = {}) {
    const bizDate = this.parseLocalDate(dto.bizDate) || this.localDateOnly(new Date());
    const profiles = await this.db.customerProfile.findMany({
      where: { tenantId, responsibleCoachId: { not: null } },
      include: this.profileSummaryInclude(tenantId),
    });
    const candidates = profiles.filter((profile: any) => {
      const days = this.getBirthdayInDays(profile.user?.birthday);
      return days !== null && days <= 7;
    });
    const templateId = process.env.WECHAT_BIRTHDAY_REMINDER_TEMPLATE_ID || '';
    const logs = [];
    for (const profile of candidates) {
      const status = templateId ? 'PENDING_CONFIG' : 'SKIPPED';
      const failReason = templateId ? '订阅消息真实发送待微信授权与发送实现' : '未配置 WECHAT_BIRTHDAY_REMINDER_TEMPLATE_ID';
      const existing = await this.db.customerSubscriptionMessageLog.findFirst({
        where: {
          tenantId,
          coachId: profile.responsibleCoachId,
          customerUserId: profile.userId,
          messageType: 'BIRTHDAY',
          bizDate,
        },
        orderBy: { createdAt: 'desc' },
      });
      const log = existing || await this.db.customerSubscriptionMessageLog.create({
        data: {
          tenantId,
          coachId: profile.responsibleCoachId,
          customerUserId: profile.userId,
          templateId: templateId || null,
          messageType: 'BIRTHDAY',
          bizDate,
          status,
          failReason,
        },
      });
      logs.push(log);
    }
    return { bizDate, total: logs.length, list: logs };
  }

  async getBirthdayReminderLogs(tenantId: number, query: QueryCoachSalesDto = {}) {
    const page = Math.max(1, Number(query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 20));
    const where = { tenantId, ...(query.coachId ? { coachId: query.coachId } : {}) };
    const [list, total] = await Promise.all([
      this.db.customerSubscriptionMessageLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.db.customerSubscriptionMessageLog.count({ where }),
    ]);
    return { list, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }

  async exportCustomers(tenantId: number, query: QueryCustomerDto = {}, res: Response) {
    const result = await this.findOwnerCustomers(tenantId, { ...query, page: 1, pageSize: 100 });
    const rows = result.list.map((item: any) => ({
      手机号: item.phone,
      姓名: item.nickname,
      负责教练: item.responsibleCoachName,
      生日: this.formatLocalDate(item.birthday),
      分层: this.getCustomerSegments(item).join(','),
      标签: (item.tags || []).map((tag: any) => tag.name).join(',') || item.memberTags,
      首次开卡: this.formatLocalDate(item.firstCardOpenedAt),
      最近开卡: this.formatLocalDate(item.lastCardOpenedAt),
      最近上课: this.formatLocalDate(item.stats?.lastClassAt),
      最近跟进: this.formatLocalDate(item.lastFollowUpAt),
      风险状态: item.riskStatus,
      上课需求: item.trainingNeeds,
      健身目标: item.fitnessGoal,
      性格: item.personality,
      运动基础: item.sportBase,
      伤病禁忌: item.injuryNote,
      偏好时间: item.preferredClassTime,
      服务备注: item.serviceNote,
    }));
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, '顾客档案');
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=customer_profiles.xlsx');
    res.send(buffer);
  }

  async downloadCustomerImportTemplate(res: Response) {
    const rows = [{
      手机号: '13800138000',
      姓名: '张三',
      生日: '1990-01-01',
      负责教练: '王教练',
      标签: '减脂,续卡意向',
      性格: '外向',
      上课需求: '减脂塑形',
      健身目标: '3个月减重5kg',
      运动基础: '有基础',
      伤病禁忌: '膝盖旧伤',
      偏好时间: '工作日晚间',
      服务备注: '重点跟进',
      下次跟进日期: '2026-06-01',
    }];
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, '顾客档案导入');
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=customer_profile_import_template.xlsx');
    res.send(buffer);
  }

  async importCustomers(tenantId: number, operatorId: number | null, file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('请上传Excel文件');
    }
    const workbook = XLSX.read(file.buffer, { type: 'buffer' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet) as any[];
    const result = { total: rows.length, success: 0, failed: 0, errors: [] as Array<{ row: number; phone: string; reason: string }> };
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index];
      const rowNo = index + 2;
      const phone = String(row['手机号'] || row.phone || '').trim();
      try {
        if (!/^1[3-9]\d{9}$/.test(phone)) {
          throw new BadRequestException('手机号格式不正确');
        }
        const user = await this.upsertTenantUserFromImport(tenantId, row, phone);
        const coach = await this.resolveImportCoach(tenantId, row['负责教练'] || row.coach);
        const profile = await this.getOrCreateProfile(tenantId, user.id);
        const data = this.pickProfileUpdate({
          personality: row['性格'],
          trainingNeeds: row['上课需求'],
          fitnessGoal: row['健身目标'],
          sportBase: row['运动基础'],
          injuryNote: row['伤病禁忌'],
          preferredClassTime: row['偏好时间'],
          serviceNote: row['服务备注'],
          nextFollowDate: row['下次跟进日期'],
        } as UpdateCustomerProfileDto, 'OWNER');
        await this.db.customerProfile.update({
          where: { id: profile.id },
          data: {
            ...data,
            ...(coach && { responsibleCoachId: coach.id }),
          },
        });
        if (coach) {
          await this.ensureOpenAssignment(tenantId, user.id, coach.id, operatorId, '顾客档案导入分配负责教练');
        }
        const tagNames = String(row['标签'] || row.tags || '').split(',').map((item) => item.trim()).filter(Boolean);
        const tagIds = [];
        for (const name of tagNames) {
          const tag = await this.findOrCreateTagByName(tenantId, name);
          tagIds.push(tag.id);
        }
        if (tagIds.length) {
          await this.assignCustomerTags(tenantId, user.id, operatorId, tagIds);
        }
        result.success += 1;
      } catch (error) {
        result.failed += 1;
        result.errors.push({ row: rowNo, phone, reason: error.message || '导入失败' });
      }
    }
    return result;
  }

  private async getOrCreateProfile(tenantId: number, userId: number) {
    const existing = await this.db.customerProfile.findUnique({
      where: { tenantId_userId: { tenantId, userId } },
      include: this.profileDetailInclude(tenantId),
    });
    if (existing) return existing;
    const user = await this.findTenantUser(tenantId, userId);
    return this.db.customerProfile.create({
      data: { tenantId, userId: user.id },
      include: this.profileDetailInclude(tenantId),
    });
  }

  private async findTenantUser(tenantId: number, userId: number) {
    const user = await this.db.user.findFirst({
      where: { id: userId, tenants: { some: { tenantId } } },
      select: { id: true },
    });
    if (!user) {
      throw new NotFoundException('顾客不存在');
    }
    return user;
  }

  private async getCurrentCoach(tenantId: number, userId: number) {
    const coach = await this.db.coach.findFirst({
      where: { tenantId, userId, status: 1 },
      select: { id: true, name: true, avatar: true, userId: true },
    });
    if (!coach) {
      throw new ForbiddenException('当前账号不是在职教练');
    }
    return coach;
  }

  private async resolveCoachCustomerAccess(tenantId: number, coachId: number, userId: number): Promise<CustomerAccess | null> {
    const profile = await this.db.customerProfile.findUnique({
      where: { tenantId_userId: { tenantId, userId } },
      select: { responsibleCoachId: true },
    });
    if (profile?.responsibleCoachId === coachId) {
      return 'CURRENT';
    }
    const historical = await this.db.customerCoachAssignment.findFirst({
      where: { tenantId, userId, coachId },
      select: { id: true },
    });
    return historical ? 'HISTORICAL' : null;
  }

  private async getSalesTargetMap(tenantId: number, month: string) {
    const targets = await this.db.coachSalesTarget.findMany({ where: { tenantId, month } });
    return new Map(targets.map((target: any) => [target.coachId, target]));
  }

  private enrichSalesWithTarget(item: any, target: any, month: string) {
    const targetAmount = this.moneyToNumber(target?.targetAmount);
    const targetCardCount = Number(target?.targetCardCount || 0);
    const targetNewCustomerCount = Number(target?.targetNewCustomerCount || 0);
    return {
      ...item,
      month,
      target: target
        ? {
            id: target.id,
            targetAmount,
            targetCardCount,
            targetNewCustomerCount,
          }
        : null,
      completionRate: targetAmount > 0 ? Number((item.saleAmount / targetAmount).toFixed(4)) : 0,
      cardCountCompletionRate: targetCardCount > 0 ? Number((item.cardCount / targetCardCount).toFixed(4)) : 0,
      newCustomerCompletionRate: targetNewCustomerCount > 0 ? Number((item.newCustomerCount / targetNewCustomerCount).toFixed(4)) : 0,
      remainingAmount: Math.max(0, this.roundMoney(targetAmount - item.saleAmount)),
    };
  }

  private mapSalesTarget(target: any) {
    return {
      id: target.id,
      tenantId: target.tenantId,
      coachId: target.coachId,
      coachName: target.coach?.name || '',
      coachAvatar: this.uploadService.createResponseSignedUrl(target.coach?.avatar),
      month: target.month,
      targetAmount: this.moneyToNumber(target.targetAmount),
      targetCardCount: Number(target.targetCardCount || 0),
      targetNewCustomerCount: Number(target.targetNewCustomerCount || 0),
      createdAt: target.createdAt,
      updatedAt: target.updatedAt,
    };
  }

  private mapCustomerTag(tag: any) {
    return {
      id: tag.id,
      tenantId: tag.tenantId,
      name: tag.name,
      groupName: tag.groupName || '',
      color: tag.color || '',
      description: tag.description || '',
      status: tag.status,
      sortOrder: tag.sortOrder,
      createdAt: tag.createdAt,
      updatedAt: tag.updatedAt,
    };
  }

  private mapReferralReward(item: any) {
    return {
      id: item.id,
      tenantId: item.tenantId,
      coachId: item.coachId,
      coachName: item.coach?.name || '',
      saleLinkId: item.saleLinkId,
      memberCardId: item.memberCardId,
      referredUserId: item.referredUserId,
      sourceShareId: item.sourceShareId,
      status: item.status,
      rewardAmount: this.moneyToNumber(item.rewardAmount),
      reason: item.reason || '',
      auditedBy: item.auditedBy,
      auditedAt: item.auditedAt,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    };
  }

  private normalizeMonth(value?: string) {
    if (value && /^\d{4}-\d{2}$/.test(value)) return value;
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    return `${now.getFullYear()}-${month}`;
  }

  private monthDateRange(month: string) {
    const [year, monthPart] = month.split('-').map((item) => Number(item));
    const start = new Date(year, monthPart - 1, 1);
    const end = new Date(year, monthPart, 0);
    return {
      startDate: this.formatLocalDate(start),
      endDate: this.formatLocalDate(end),
    };
  }

  private recentMonths(month: string, count: number) {
    const [year, monthPart] = month.split('-').map((item) => Number(item));
    const result: string[] = [];
    for (let offset = count - 1; offset >= 0; offset -= 1) {
      const date = new Date(year, monthPart - 1 - offset, 1);
      result.push(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
    }
    return result;
  }

  private calcRateChange(current: number, previous: number) {
    if (!previous) return current ? 1 : 0;
    return Number(((current - previous) / previous).toFixed(4));
  }

  private getCustomerSegments(summary: any) {
    const segments: string[] = [];
    const firstCardTime = summary.firstCardOpenedAt ? new Date(summary.firstCardOpenedAt).getTime() : 0;
    if (firstCardTime && firstCardTime >= this.addDays(new Date(), -30).getTime()) segments.push('NEW');
    if (summary.stats?.lastClassAt && new Date(summary.stats.lastClassAt).getTime() >= this.addDays(new Date(), -14).getTime()) {
      segments.push('ACTIVE');
    } else {
      segments.push('INACTIVE');
    }
    if (summary.churned) segments.push('CHURN_RISK');
    if (this.moneyToNumber(summary.stats?.totalSaleAmount) >= 3000) segments.push('HIGH_VALUE');
    if (summary.birthdayInDays !== null && summary.birthdayInDays <= 7) segments.push('BIRTHDAY');
    return segments;
  }

  private matchesCustomerSegment(summary: any, segment?: string) {
    const normalized = segment?.trim();
    if (!normalized) return true;
    return this.getCustomerSegments(summary).includes(normalized);
  }

  private parseLocalDate(value?: string) {
    if (!value) return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return null;
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }

  private localDateOnly(date: Date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  private formatLocalDate(value?: Date | string | null) {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }

  private async upsertTenantUserFromImport(tenantId: number, row: any, phone: string) {
    const nickname = String(row['姓名'] || row.name || row.nickname || '').trim();
    const birthday = this.parseLocalDate(String(row['生日'] || row.birthday || '').trim());
    let user = await this.db.user.findUnique({ where: { phone } });
    if (user) {
      user = await this.db.user.update({
        where: { id: user.id },
        data: {
          ...(nickname && { nickname }),
          ...(birthday && { birthday }),
        },
      });
      const relation = await this.db.tenantUser.findUnique({ where: { tenantId_userId: { tenantId, userId: user.id } } });
      if (!relation) {
        await this.db.tenantUser.create({ data: { tenantId, userId: user.id } });
      }
      return user;
    }
    return this.db.user.create({
      data: {
        phone,
        nickname: nickname || `会员${phone.slice(-4)}`,
        birthday,
        role: 'USER',
        tenants: { create: { tenantId } },
      },
    });
  }

  private async resolveImportCoach(tenantId: number, value: unknown) {
    const keyword = String(value || '').trim();
    if (!keyword) return null;
    return this.db.coach.findFirst({
      where: {
        tenantId,
        status: 1,
        OR: [{ name: keyword }, { phone: keyword }],
      },
      select: { id: true, name: true },
    });
  }

  private async findOrCreateTagByName(tenantId: number, name: string) {
    const existing = await this.db.customerTag.findUnique({ where: { tenantId_name: { tenantId, name } } });
    if (existing) return existing;
    return this.db.customerTag.create({
      data: { tenantId, name, status: 1 },
    });
  }

  private async ensureOpenAssignment(
    tenantId: number,
    userId: number,
    coachId: number,
    operatorId: number | null,
    reason: string,
  ) {
    const existing = await this.db.customerCoachAssignment.findFirst({
      where: { tenantId, userId, coachId, endedAt: null },
      select: { id: true },
    });
    if (existing) return existing;
    await this.db.customerCoachAssignment.updateMany({
      where: { tenantId, userId, endedAt: null },
      data: { endedAt: new Date(), endedBy: operatorId },
    });
    return this.db.customerCoachAssignment.create({
      data: {
        tenantId,
        userId,
        coachId,
        assignedBy: operatorId,
        reason,
      },
    });
  }

  private async mapCustomerDetail(profile: any, access: CustomerAccess) {
    const [cards, bookings, trainingRecords, followUps, assignments, stats] = await Promise.all([
      this.db.memberCard.findMany({
        where: { tenantId: profile.tenantId, userId: profile.userId },
        include: {
          template: true,
          salesCoach: { select: { id: true, name: true } },
        },
        orderBy: [{ createdAt: 'desc' }],
      }),
      this.db.booking.findMany({
        where: { tenantId: profile.tenantId, userId: profile.userId },
        include: {
          schedule: {
            include: {
              course: { select: { id: true, name: true } },
              coach: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      this.db.trainingRecord.findMany({
        where: { tenantId: profile.tenantId, userId: profile.userId, status: 'ACTIVE' },
        include: { coach: { select: { id: true, name: true } } },
        orderBy: { trainedAt: 'desc' },
        take: 20,
      }),
      this.db.studentFollowUp.findMany({
        where: { tenantId: profile.tenantId, studentUserId: profile.userId },
        include: { coach: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      this.getAssignments(profile.tenantId, profile.userId),
      this.calculateCustomerStats(profile.tenantId, profile.userId, profile),
    ]);

    return {
      ...this.mapProfileBase(profile),
      access,
      editable: access === 'CURRENT',
      stats,
      memberCards: cards.map((card: any) => this.mapCard(card)),
      bookings: bookings.map((booking: any) => ({
        id: booking.id,
        bookingNo: booking.bookingNo,
        courseName: booking.schedule?.course?.name || '',
        coachName: booking.schedule?.coach?.name || '',
        startTime: booking.schedule?.startTime || null,
        status: booking.status,
        createdAt: booking.createdAt,
      })),
      trainingRecords: trainingRecords.map((record: any) => ({
        id: record.id,
        courseName: record.courseName,
        coachName: record.coach?.name || '',
        trainedAt: record.trainedAt,
        location: record.location || '',
        source: record.source,
        status: record.status,
      })),
      followUps: followUps.map((item: any) => ({
        id: item.id,
        coachId: item.coachId,
        coachName: item.coach?.name || '',
        content: item.content,
        nextFollowDate: item.nextFollowDate,
        createdAt: item.createdAt,
      })),
      assignments,
    };
  }

  private async mapProfileSummary(profile: any) {
    const stats = await this.calculateCustomerStats(profile.tenantId, profile.userId, profile);
    return {
      ...this.mapProfileBase(profile),
      stats,
      birthdayInDays: this.getBirthdayInDays(profile.user?.birthday),
      riskFlags: stats.riskFlags,
      churned: stats.churned,
    };
  }

  private mapProfileBase(profile: any) {
    return {
      id: profile.id,
      tenantId: profile.tenantId,
      userId: profile.userId,
      phone: profile.user?.phone || '',
      nickname: profile.user?.nickname || '',
      avatar: this.uploadService.createResponseSignedUrl(profile.user?.avatar),
      gender: profile.user?.gender ?? 0,
      birthday: profile.user?.birthday || null,
      responsibleCoachId: profile.responsibleCoachId,
      responsibleCoachName: profile.responsibleCoach?.name || '',
      firstCardOpenedAt: profile.firstCardOpenedAt,
      lastCardOpenedAt: profile.lastCardOpenedAt,
      lastClassAt: profile.lastClassAt,
      lastFollowUpAt: profile.lastFollowUpAt,
      personality: profile.personality || '',
      trainingNeeds: profile.trainingNeeds || '',
      fitnessGoal: profile.fitnessGoal || '',
      sportBase: profile.sportBase || '',
      injuryNote: profile.injuryNote || '',
      preferredClassTime: profile.preferredClassTime || '',
      memberTags: profile.memberTags || '',
      serviceNote: profile.serviceNote || '',
      riskStatus: profile.riskStatus || 'NORMAL',
      nextFollowDate: profile.nextFollowDate,
      tags: (profile.user?.customerTagAssignments || [])
        .filter((item: any) => item.tag)
        .map((item: any) => this.mapCustomerTag(item.tag)),
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
    };
  }

  private mapCard(card: any) {
    return {
      id: card.id,
      cardNo: card.cardNo,
      templateId: card.templateId,
      templateName: card.template?.name || '',
      type: card.template?.type || '',
      remainingTimes: card.remainingTimes,
      expiredAt: card.expiredAt,
      status: card.status,
      salesCoachId: card.salesCoachId,
      salesCoachName: card.salesCoach?.name || '',
      saleAmount: this.moneyToNumber(card.saleAmount ?? card.template?.price),
      saleSource: card.saleSource || '',
      soldAt: card.soldAt || card.createdAt,
      userId: card.userId,
      userName: card.user?.nickname || card.user?.phone || '',
      userPhone: card.user?.phone || '',
      createdAt: card.createdAt,
    };
  }

  private async calculateCustomerStats(tenantId: number, userId: number, profile: any) {
    const now = new Date();
    const inactiveSince = this.addDays(now, -14);
    const churnSince = this.addDays(now, -30);
    const expiringBefore = this.addDays(now, 7);
    const [allCards, completedBookings, lastTrainingRecord, lastBooking] = await Promise.all([
      this.db.memberCard.findMany({
        where: { tenantId, userId },
        include: { template: true },
      }),
      this.db.booking.count({
        where: { tenantId, userId, status: { in: ['CHECKED_IN', 'COMPLETED'] } },
      }),
      this.db.trainingRecord.findFirst({
        where: { tenantId, userId, status: 'ACTIVE' },
        orderBy: { trainedAt: 'desc' },
        select: { trainedAt: true },
      }),
      this.db.booking.findFirst({
        where: { tenantId, userId, status: { in: ['CHECKED_IN', 'COMPLETED'] } },
        include: { schedule: { select: { startTime: true } } },
        orderBy: { updatedAt: 'desc' },
      }),
    ]);

    const activeCards = allCards.filter((card: any) => card.status === 1);
    const totalCards = allCards.length;
    const totalSaleAmount = allCards
      .filter((card: any) => card.status !== 3 && !card.refundedAt && !card.voidedAt)
      .reduce((sum: number, card: any) => sum + this.moneyToNumber(card.saleAmount ?? card.template?.price), 0);
    const lastClassAt = this.maxDate(lastTrainingRecord?.trainedAt, lastBooking?.schedule?.startTime, profile.lastClassAt);
    const hasActiveCard = activeCards.length > 0;
    const hasRecent14Class = !!lastClassAt && lastClassAt >= inactiveSince;
    const hasRecent30Class = !!lastClassAt && lastClassAt >= churnSince;
    const riskFlags: string[] = [];

    if (activeCards.some((card: any) => card.expiredAt && card.expiredAt <= expiringBefore)) {
      riskFlags.push('CARD_EXPIRING');
    }
    if (activeCards.some((card: any) => card.remainingTimes !== null && card.remainingTimes !== undefined && card.remainingTimes <= 1)) {
      riskFlags.push('LOW_REMAINING_TIMES');
    }
    if (!hasRecent14Class) {
      riskFlags.push('INACTIVE_14_DAYS');
    }
    if (this.getBirthdayInDays(profile.user?.birthday) !== null && this.getBirthdayInDays(profile.user?.birthday)! <= 7) {
      riskFlags.push('BIRTHDAY_7_DAYS');
    }
    if (profile.nextFollowDate && profile.nextFollowDate <= now) {
      riskFlags.push('FOLLOW_UP_DUE');
    }

    const churned = !hasActiveCard && !hasRecent30Class;
    return {
      activeCardCount: activeCards.length,
      totalCardCount: totalCards,
      completedClassCount: completedBookings,
      totalSaleAmount: this.roundMoney(totalSaleAmount),
      lastClassAt,
      riskFlags,
      churned,
    };
  }

  private async calculateProfileRisk(profile: any) {
    const stats = await this.calculateCustomerStats(profile.tenantId, profile.userId, profile);
    return {
      profile,
      churned: stats.churned,
      riskFlags: stats.riskFlags,
    };
  }

  private countNewCustomers(cards: any[], coachId: number) {
    const cardsByUser = new Map<number, any[]>();
    cards.forEach((card) => {
      const list = cardsByUser.get(card.userId) || [];
      list.push(card);
      cardsByUser.set(card.userId, list);
    });
    let count = 0;
    cardsByUser.forEach((userCards) => {
      userCards.sort((a, b) => new Date(a.soldAt || a.createdAt).getTime() - new Date(b.soldAt || b.createdAt).getTime());
      const first = userCards[0];
      if (first?.salesCoachId === coachId && first.status !== 3) {
        count += 1;
      }
    });
    return count;
  }

  private pickProfileUpdate(dto: UpdateCustomerProfileDto, scope: 'OWNER' | 'COACH') {
    const selfFields = ['personality', 'trainingNeeds', 'fitnessGoal', 'sportBase', 'injuryNote', 'preferredClassTime'];
    const serviceFields = ['memberTags', 'serviceNote', 'riskStatus', 'nextFollowDate'];
    const allowed = scope === 'OWNER' || scope === 'COACH' ? [...selfFields, ...serviceFields] : [];
    const data: Record<string, unknown> = {};
    allowed.forEach((field) => {
      const value = (dto as any)[field];
      if (value !== undefined) {
        data[field] = field === 'nextFollowDate' && value ? new Date(value) : this.normalizeText(value);
      }
    });
    return data;
  }

  private createSoldAtWhere(query: QueryCoachSalesDto) {
    const soldAt: Record<string, Date> = {};
    if (query.startDate) {
      soldAt.gte = new Date(query.startDate);
    }
    if (query.endDate) {
      const end = new Date(query.endDate);
      end.setHours(23, 59, 59, 999);
      soldAt.lte = end;
    }
    return Object.keys(soldAt).length ? { soldAt } : {};
  }

  private profileSummaryInclude(tenantId: number) {
    return {
      user: {
        select: {
          id: true,
          phone: true,
          nickname: true,
          avatar: true,
          gender: true,
          birthday: true,
          customerTagAssignments: {
            where: { tenantId },
            include: { tag: true },
          },
        },
      },
      responsibleCoach: {
        select: { id: true, name: true, avatar: true },
      },
    };
  }

  private profileDetailInclude(tenantId: number) {
    return this.profileSummaryInclude(tenantId);
  }

  private get db(): any {
    return this.prisma as any;
  }

  private normalizeText(value: unknown) {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length ? trimmed : null;
  }

  private moneyToNumber(value: unknown) {
    if (value === null || value === undefined) return 0;
    const numberValue = Number(value);
    return Number.isFinite(numberValue) ? numberValue : 0;
  }

  private roundMoney(value: number) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  private calculateCardSaleCommission(
    saleAmount: number,
    template: { commissionMode?: string | null; commissionRate?: unknown; commissionAmount?: unknown } | null | undefined,
    coachCommissionRate: unknown,
  ) {
    const mode = String(template?.commissionMode || 'COACH_DEFAULT').toUpperCase();
    if (mode === 'NONE') return 0;
    if (mode === 'FIXED') return this.roundMoney(this.moneyToNumber(template?.commissionAmount));
    if (mode === 'RATE') return this.roundMoney(saleAmount * this.moneyToNumber(template?.commissionRate));
    return this.roundMoney(saleAmount * this.moneyToNumber(coachCommissionRate));
  }

  private addDays(date: Date, days: number) {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
  }

  private maxDate(...dates: Array<Date | null | undefined>) {
    const valid = dates.filter((item): item is Date => !!item);
    if (!valid.length) return null;
    return new Date(Math.max(...valid.map((item) => item.getTime())));
  }

  private getBirthdayInDays(birthday?: Date | null) {
    if (!birthday) return null;
    const now = new Date();
    const next = new Date(now.getFullYear(), birthday.getMonth(), birthday.getDate());
    if (next < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
      next.setFullYear(now.getFullYear() + 1);
    }
    const diff = next.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return Math.ceil(diff / 86400000);
  }

  private isBirthdayWithinDays(birthday?: Date | null, days = 7) {
    const inDays = this.getBirthdayInDays(birthday);
    return inDays !== null && inDays <= days;
  }

  private matchesCustomerTag(summary: any, tag?: string) {
    const normalized = tag?.trim();
    if (!normalized) return true;
    if (normalized === 'expiring') {
      return Array.isArray(summary.riskFlags) && summary.riskFlags.includes('CARD_EXPIRING');
    }
    if (normalized === 'inactive') {
      return !!summary.churned || (Array.isArray(summary.riskFlags) && summary.riskFlags.includes('INACTIVE_14_DAYS'));
    }
    if (normalized === 'new') {
      const source = summary.firstCardOpenedAt || summary.createdAt;
      if (!source) return false;
      return new Date(source).getTime() >= this.addDays(new Date(), -30).getTime();
    }
    return true;
  }

  private async createAudit(
    tenantId: number,
    userId: number,
    operatorId: number | null,
    action: string,
    before: unknown,
    after: unknown,
  ) {
    return this.db.customerProfileAudit.create({
      data: {
        tenantId,
        userId,
        operatorId,
        action,
        beforeJson: this.safeJson(before),
        afterJson: this.safeJson(after),
      },
    });
  }

  private safeJson(value: unknown) {
    return JSON.stringify(value, (_key, item) => {
      if (item instanceof Date) return item.toISOString();
      if (typeof item === 'bigint') return item.toString();
      return item;
    });
  }
}
