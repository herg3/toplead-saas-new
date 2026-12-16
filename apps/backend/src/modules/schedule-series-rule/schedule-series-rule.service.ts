import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveTenantStoreId } from '../store/store-resolver';
import { ScheduleNotificationService } from '../schedule-notification/schedule-notification.service';
import { SchedulePolicyService } from '../schedule-policy/schedule-policy.service';
import {
  CreateScheduleSeriesRuleDto,
  CreateScheduleExceptionDto,
  PreviewScheduleSeriesRuleChangeDto,
  QueryScheduleSeriesRuleDto,
  UpdateScheduleExceptionDto,
  UpdateScheduleSeriesRuleDto,
} from './dto';

type RuleTx = Prisma.TransactionClient | PrismaService;

type ScheduleOperatorMeta = {
  id: number;
  role: 'OWNER' | 'COACH' | 'SYSTEM';
};

type CreateSeriesRuleMeta = {
  tenantId: number;
  courseId: number;
  coachId: number;
  resourceId?: number | null;
  name?: string | null;
  startDate: Date;
  endDate: Date;
  weekdays: string;
  startTime: string;
  endTime: string;
  location?: string | null;
  maxStudents: number;
  operator?: ScheduleOperatorMeta;
};

type SyncSeriesRuleMeta = {
  tenantId: number;
  ruleId: number;
  coachId: number;
  resourceId?: number | null;
  startDate: Date;
  endDate: Date;
  weekdays: string;
  startTime: string;
  endTime: string;
  location?: string | null;
  maxStudents: number;
  status?: 'ACTIVE' | 'PAUSED' | 'ENDED';
};

type SplitSeriesRuleMeta = {
  tenantId: number;
  ruleId: number;
  splitStartDate: Date;
  coachId: number;
  resourceId?: number | null;
  startDate: Date;
  endDate: Date;
  weekdays: string;
  startTime: string;
  endTime: string;
  location?: string | null;
  maxStudents: number;
  operator?: ScheduleOperatorMeta;
};

type UpsertExceptionMeta = {
  tenantId: number;
  seriesId: number;
  scheduleId: number;
  targetDate: Date;
  actionType: 'CANCEL' | 'RESCHEDULE' | 'SUBSTITUTE' | 'CHANGE_RESOURCE';
  newCoachId?: number | null;
  newResourceId?: number | null;
  newStartTime?: Date | null;
  newEndTime?: Date | null;
  reason?: string;
  operator?: ScheduleOperatorMeta;
};

@Injectable()
export class ScheduleSeriesRuleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly schedulePolicyService: SchedulePolicyService,
    private readonly scheduleNotificationService: ScheduleNotificationService,
  ) {}

  async findAll(tenantId: number, query: QueryScheduleSeriesRuleDto) {
    const page = query.page || 1;
    const pageSize = query.pageSize || 20;
    const skip = (page - 1) * pageSize;

    const where: Prisma.ScheduleSeriesRuleWhereInput = {
      tenantId,
      ...(query.courseId ? { courseId: query.courseId } : {}),
      ...(query.coachId ? { coachId: query.coachId } : {}),
      ...(query.status ? { status: query.status as any } : {}),
    };

    const [list, total] = await Promise.all([
      this.prisma.scheduleSeriesRule.findMany({
        where,
        include: {
          course: {
            select: { id: true, name: true, type: true, coverImage: true },
          },
          coach: {
            select: { id: true, name: true, avatar: true },
          },
          resource: {
            select: { id: true, name: true, type: true, capacity: true },
          },
          creator: {
            select: { id: true, nickname: true, phone: true },
          },
          _count: {
            select: {
              legacySeries: true,
              exceptionRules: true,
            },
          },
        },
        skip,
        take: pageSize,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      }),
      this.prisma.scheduleSeriesRule.count({ where }),
    ]);

    return {
      list,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async createRule(
    tenantId: number,
    dto: CreateScheduleSeriesRuleDto,
    operator: ScheduleOperatorMeta,
  ) {
    const course = await this.prisma.course.findFirst({
      where: { id: dto.courseId, tenantId, status: 1 },
      select: { id: true, name: true, maxStudents: true, allowedCoachIds: true },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    await this.ensureCoachExists(tenantId, dto.coachId);
    this.assertCoachCanTeachCourse(course, dto.coachId);

    if (dto.resourceId) {
      await this.ensureResourceExists(tenantId, dto.resourceId);
    }

    const startDate = this.toDateOnly(new Date(dto.startDate));
    const endDate = this.toDateOnly(new Date(dto.endDate));
    if (startDate > endDate) {
      throw new BadRequestException('End date cannot be earlier than start date');
    }

    const weekdayList = this.parseWeekdays(dto.weekdays);
    if (!weekdayList.length) {
      throw new BadRequestException('Weekdays are required');
    }

    const candidates = this.generateScheduleDates(
      startDate,
      endDate,
      weekdayList,
      dto.startTime,
      dto.endTime,
    );

    if (!candidates.length) {
      throw new BadRequestException('No schedules can be generated in the selected range');
    }

    for (const item of candidates) {
      await this.schedulePolicyService.assertScheduleAllowed(
        tenantId,
        dto.coachId,
        item.startTime,
        item.endTime,
      );

      const hasConflict = await this.hasScheduleConflict(
        tenantId,
        dto.coachId,
        item.startTime,
        item.endTime,
        dto.resourceId,
      );

      if (hasConflict) {
        throw new BadRequestException(
          `${this.formatLocalDateTime(item.startTime)} 存在排课冲突，请调整时间、教练或资源后再试`,
        );
      }
    }

    const seriesStoreId = await resolveTenantStoreId(this.prisma, tenantId);

    return this.prisma.$transaction(async (tx) => {
      const rule = await this.createRuleSource(tx, {
        tenantId,
        courseId: dto.courseId,
        coachId: dto.coachId,
        resourceId: dto.resourceId,
        name: dto.name || course.name,
        startDate,
        endDate,
        weekdays: weekdayList.join(','),
        startTime: dto.startTime,
        endTime: dto.endTime,
        location: dto.location,
        maxStudents: dto.maxStudents || course.maxStudents,
        operator,
      });

      const series = await tx.scheduleSeries.create({
        data: {
          tenantId,
          courseId: dto.courseId,
          coachId: dto.coachId,
          ruleId: rule.id,
          resourceId: dto.resourceId ?? null,
          startDate,
          endDate,
          weekdays: weekdayList.join(','),
          startTime: dto.startTime,
          endTime: dto.endTime,
          location: dto.location || null,
          maxStudents: dto.maxStudents || course.maxStudents,
          status: 1,
        },
      });

      for (const item of candidates) {
        await tx.courseSchedule.create({
          data: {
            tenantId,
            courseId: dto.courseId,
            coachId: dto.coachId,
            storeId: seriesStoreId,
            seriesId: series.id,
            resourceId: dto.resourceId ?? null,
            startTime: item.startTime,
            endTime: item.endTime,
            location: dto.location || null,
            maxStudents: dto.maxStudents || course.maxStudents,
            status: 'SCHEDULED',
          },
        });
      }

      return {
        rule,
        seriesId: series.id,
        generatedSchedules: candidates.length,
      };
    });
  }

  async findExceptions(tenantId: number, ruleId: number) {
    const rule = await this.prisma.scheduleSeriesRule.findFirst({
      where: { id: ruleId, tenantId },
      select: { id: true },
    });

    if (!rule) {
      throw new NotFoundException('Schedule series rule not found');
    }

    return this.prisma.scheduleExceptionRule.findMany({
      where: {
        tenantId,
        seriesRuleId: ruleId,
      },
      include: {
        schedule: {
          select: {
            id: true,
            startTime: true,
            endTime: true,
            status: true,
          },
        },
        newCoach: {
          select: { id: true, name: true, avatar: true },
        },
        newResource: {
          select: { id: true, name: true, type: true, capacity: true },
        },
        creator: {
          select: { id: true, nickname: true, phone: true },
        },
      },
      orderBy: [{ targetDate: 'asc' }, { id: 'asc' }],
    });
  }

  async previewRuleChange(
    tenantId: number,
    ruleId: number,
    dto: PreviewScheduleSeriesRuleChangeDto,
  ) {
    const rule = await this.ensureRule(tenantId, ruleId);

    if (dto.actionType === 'PAUSE' || dto.actionType === 'RESUME') {
      const futureSchedules = await this.prisma.courseSchedule.findMany({
        where: {
          tenantId,
          series: { is: { ruleId } },
          startTime: { gte: new Date() },
          status: { notIn: ['COMPLETED', 'CANCELLED'] },
        },
        select: {
          id: true,
          bookedCount: true,
          startTime: true,
        },
      });

      const bookingStats = await this.getBookingImpactSummary(
        tenantId,
        futureSchedules.map((item) => item.id),
      );
      const validationErrors: string[] = [];

      if (dto.actionType === 'RESUME' && rule.status === 'ENDED') {
        validationErrors.push('已结束规则不可恢复');
      }

      return {
        actionType: dto.actionType,
        affectedSchedules: futureSchedules.length,
        affectedBookings: bookingStats.affectedBookings,
        affectedWaitlists: bookingStats.affectedWaitlists,
        notifyUsers: 0,
        requiresConfirmation: false,
        canApply: validationErrors.length === 0,
        validationErrors,
        notes: [
          dto.actionType === 'PAUSE'
            ? '暂停规则只会阻止后续继续按规则管理，不会自动取消已生成排课'
            : '恢复规则只会恢复规则状态，不会补生成历史缺失排课',
        ],
      };
    }

    if (dto.actionType === 'REMOVE_EXCEPTION') {
      if (!dto.exceptionId) {
        throw new BadRequestException('Preview remove exception requires exception id');
      }

      const existing = await this.prisma.scheduleExceptionRule.findFirst({
        where: { id: dto.exceptionId, tenantId, seriesRuleId: ruleId },
        include: {
          seriesRule: {
            include: {
              course: {
                select: { id: true, allowedCoachIds: true },
              },
            },
          },
        },
      });

      if (!existing) {
        throw new NotFoundException('Schedule exception not found');
      }

      const schedule = await this.resolveScheduleForRule(
        tenantId,
        ruleId,
        existing.targetDate.toISOString(),
        existing.scheduleId || undefined,
      );

      const baselineStart = this.mergeDateAndClock(existing.targetDate, existing.seriesRule.startTime);
      const baselineEnd = this.mergeDateAndClock(existing.targetDate, existing.seriesRule.endTime);
      const validationErrors = await this.collectValidationErrorsForSchedule(
        tenantId,
        existing.seriesRule,
        schedule,
        {
          nextCoachId: existing.seriesRule.coachId,
          nextResourceId: existing.seriesRule.resourceId ?? null,
          nextStartTime: baselineStart,
          nextEndTime: baselineEnd,
        },
      );
      const bookingStats = await this.getBookingImpactSummary(tenantId, [schedule.id]);

      return {
        actionType: dto.actionType,
        affectedSchedules: 1,
        affectedBookings: bookingStats.affectedBookings,
        affectedWaitlists: bookingStats.affectedWaitlists,
        notifyUsers: bookingStats.notifyUsers,
        requiresConfirmation: bookingStats.totalRecords > 0,
        canApply: validationErrors.length === 0,
        validationErrors,
        notes: ['撤销例外后，该节课将恢复到系列规则基线配置'],
      };
    }

    const targetDate = dto.targetDate || new Date().toISOString();
    const schedule = await this.resolveScheduleForRule(
      tenantId,
      ruleId,
      targetDate,
      dto.scheduleId,
    );

    const payload = dto.actionType === 'UPDATE_EXCEPTION'
      ? await this.buildExistingExceptionPayload(tenantId, dto.exceptionId, dto, schedule, ruleId)
      : {
          actionType: dto.exceptionActionType,
          newCoachId: dto.newCoachId,
          newResourceId: dto.newResourceId,
          newStartTime: dto.newStartTime ? new Date(dto.newStartTime) : undefined,
          newEndTime: dto.newEndTime ? new Date(dto.newEndTime) : undefined,
          reason: dto.reason,
        };

    if (!payload.actionType) {
      throw new BadRequestException('Preview exception requires exception action type');
    }

    const validationErrors = await this.collectExceptionValidationErrors(
      tenantId,
      rule,
      schedule,
      {
        actionType: payload.actionType,
        newCoachId: payload.newCoachId,
        newResourceId: payload.newResourceId,
        newStartTime: payload.newStartTime,
        newEndTime: payload.newEndTime,
      },
    );
    const bookingStats = await this.getBookingImpactSummary(tenantId, [schedule.id]);

    return {
      actionType: dto.actionType,
      exceptionActionType: payload.actionType,
      affectedSchedules: 1,
      affectedBookings: bookingStats.affectedBookings,
      affectedWaitlists: bookingStats.affectedWaitlists,
      notifyUsers: payload.actionType === 'CANCEL' ? bookingStats.notifyUsers : bookingStats.notifyUsers,
      requiresConfirmation: bookingStats.totalRecords > 0,
      canApply: validationErrors.length === 0,
      validationErrors,
      notes: [
        payload.actionType === 'CANCEL'
          ? '停课会取消当前节次的有效预约并触发通知'
          : '例外变更只作用于当前指定日期，不影响整个系列',
      ],
    };
  }

  async createRuleSource(tx: RuleTx, meta: CreateSeriesRuleMeta) {
    return tx.scheduleSeriesRule.create({
      data: {
        tenantId: meta.tenantId,
        courseId: meta.courseId,
        coachId: meta.coachId,
        resourceId: meta.resourceId ?? null,
        name: meta.name || null,
        startDate: meta.startDate,
        endDate: meta.endDate,
        weekdays: meta.weekdays,
        startTime: meta.startTime,
        endTime: meta.endTime,
        location: meta.location || null,
        maxStudents: meta.maxStudents,
        status: 'ACTIVE',
        createdBy: meta.operator?.id || null,
        createdRole: meta.operator?.role || 'SYSTEM',
      },
    });
  }

  async syncRuleSource(tx: RuleTx, meta: SyncSeriesRuleMeta) {
    return tx.scheduleSeriesRule.update({
      where: { id: meta.ruleId },
      data: {
        coachId: meta.coachId,
        resourceId: meta.resourceId ?? null,
        startDate: meta.startDate,
        endDate: meta.endDate,
        weekdays: meta.weekdays,
        startTime: meta.startTime,
        endTime: meta.endTime,
        location: meta.location || null,
        maxStudents: meta.maxStudents,
        status: meta.status || 'ACTIVE',
      },
    });
  }

  async splitRuleSource(tx: RuleTx, meta: SplitSeriesRuleMeta) {
    const currentRule = await tx.scheduleSeriesRule.findFirst({
      where: { id: meta.ruleId, tenantId: meta.tenantId },
    });

    if (!currentRule) {
      return null;
    }

    const previousEndDate = this.getPreviousDate(meta.splitStartDate);
    await tx.scheduleSeriesRule.update({
      where: { id: meta.ruleId },
      data: {
        endDate: previousEndDate,
        status: 'ENDED',
      },
    });

    return tx.scheduleSeriesRule.create({
      data: {
        tenantId: meta.tenantId,
        courseId: currentRule.courseId,
        coachId: meta.coachId,
        resourceId: meta.resourceId ?? null,
        name: currentRule.name,
        startDate: meta.startDate,
        endDate: meta.endDate,
        weekdays: meta.weekdays,
        startTime: meta.startTime,
        endTime: meta.endTime,
        location: meta.location || null,
        maxStudents: meta.maxStudents,
        status: 'ACTIVE',
        createdBy: meta.operator?.id || null,
        createdRole: meta.operator?.role || 'SYSTEM',
      },
    });
  }

  async markRuleEndedFromDate(
    tx: RuleTx,
    tenantId: number,
    ruleId: number | null | undefined,
    splitStartDate: Date,
  ) {
    if (!ruleId) {
      return null;
    }

    const rule = await tx.scheduleSeriesRule.findFirst({
      where: { id: ruleId, tenantId },
      select: { id: true },
    });

    if (!rule) {
      return null;
    }

    return tx.scheduleSeriesRule.update({
      where: { id: ruleId },
      data: {
        endDate: this.getPreviousDate(splitStartDate),
        status: 'ENDED',
      },
    });
  }

  async markRuleEnded(tx: RuleTx, tenantId: number, ruleId: number | null | undefined) {
    if (!ruleId) {
      return null;
    }

    const rule = await tx.scheduleSeriesRule.findFirst({
      where: { id: ruleId, tenantId },
      select: { id: true },
    });

    if (!rule) {
      return null;
    }

    return tx.scheduleSeriesRule.update({
      where: { id: ruleId },
      data: { status: 'ENDED' },
    });
  }

  async upsertExceptionForSchedule(tx: RuleTx, meta: UpsertExceptionMeta) {
    const series = await tx.scheduleSeries.findFirst({
      where: { id: meta.seriesId, tenantId: meta.tenantId },
      select: { ruleId: true },
    });

    if (!series?.ruleId) {
      return null;
    }

    const existing = await tx.scheduleExceptionRule.findFirst({
      where: {
        tenantId: meta.tenantId,
        seriesRuleId: series.ruleId,
        scheduleId: meta.scheduleId,
        status: { not: 'REVOKED' },
      },
    });

    const data = {
      targetDate: this.toDateOnly(meta.targetDate),
      actionType: meta.actionType,
      newCoachId: meta.newCoachId ?? null,
      newResourceId: meta.newResourceId ?? null,
      newStartTime: meta.newStartTime ?? null,
      newEndTime: meta.newEndTime ?? null,
      reason: meta.reason || null,
      status: 'ACTIVE' as const,
      createdBy: meta.operator?.id || null,
      createdRole: meta.operator?.role || 'SYSTEM',
    };

    if (existing) {
      return tx.scheduleExceptionRule.update({
        where: { id: existing.id },
        data,
      });
    }

    return tx.scheduleExceptionRule.create({
      data: {
        tenantId: meta.tenantId,
        seriesRuleId: series.ruleId,
        scheduleId: meta.scheduleId,
        ...data,
      },
    });
  }

  async getRuleIdBySeriesId(
    tx: RuleTx,
    tenantId: number,
    seriesId: number | null | undefined,
  ) {
    if (!seriesId) {
      return null;
    }

    const series = await tx.scheduleSeries.findFirst({
      where: { id: seriesId, tenantId },
      select: { ruleId: true },
    });

    return series?.ruleId || null;
  }

  async updateRule(
    tenantId: number,
    ruleId: number,
    dto: UpdateScheduleSeriesRuleDto,
    operator: ScheduleOperatorMeta,
  ) {
    const rule = await this.prisma.scheduleSeriesRule.findFirst({
      where: { id: ruleId, tenantId },
      include: {
        course: {
          select: { id: true, allowedCoachIds: true },
        },
      },
    });

    if (!rule) {
      throw new NotFoundException('Schedule series rule not found');
    }

    const nextCoachId = dto.coachId ?? rule.coachId;
    const nextResourceId =
      dto.resourceId !== undefined ? dto.resourceId ?? null : rule.resourceId ?? null;

    if (dto.coachId) {
      await this.ensureCoachExists(tenantId, dto.coachId);
      this.assertCoachCanTeachCourse(rule.course, dto.coachId);
    }

    if (dto.resourceId) {
      await this.ensureResourceExists(tenantId, dto.resourceId);
    }

    const futureSchedules = await this.prisma.courseSchedule.findMany({
      where: {
        tenantId,
        series: { is: { ruleId } },
        startTime: { gte: new Date() },
        status: { notIn: ['COMPLETED', 'CANCELLED'] },
      },
      orderBy: { startTime: 'asc' },
    });

    for (const item of futureSchedules) {
      if (
        dto.coachId !== undefined ||
        dto.resourceId !== undefined
      ) {
        await this.schedulePolicyService.assertScheduleAllowed(
          tenantId,
          nextCoachId,
          item.startTime,
          item.endTime,
        );

        const hasConflict = await this.hasScheduleConflict(
          tenantId,
          nextCoachId,
          item.startTime,
          item.endTime,
          nextResourceId,
          item.id,
        );

        if (hasConflict) {
          throw new BadRequestException(
            `${item.startTime.toISOString().split('T')[0]} has schedule conflict`,
          );
        }
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedRule = await tx.scheduleSeriesRule.update({
        where: { id: ruleId },
        data: {
          name: dto.name !== undefined ? dto.name?.trim() || null : undefined,
          coachId: dto.coachId,
          resourceId: dto.resourceId !== undefined ? nextResourceId : undefined,
          location: dto.location !== undefined ? dto.location?.trim() || null : undefined,
          maxStudents: dto.maxStudents,
          status: dto.status as any,
          createdBy: operator.id,
          createdRole: operator.role,
        },
      });

      await tx.scheduleSeries.updateMany({
        where: { tenantId, ruleId },
        data: {
          coachId: dto.coachId,
          resourceId: dto.resourceId !== undefined ? nextResourceId : undefined,
          location: dto.location !== undefined ? dto.location?.trim() || null : undefined,
          maxStudents: dto.maxStudents,
        },
      });

      for (const item of futureSchedules) {
        await tx.courseSchedule.update({
          where: { id: item.id },
          data: {
            coachId: dto.coachId,
            resourceId: dto.resourceId !== undefined ? nextResourceId : undefined,
            location: dto.location !== undefined ? dto.location?.trim() || null : undefined,
            maxStudents: dto.maxStudents,
          },
        });
      }

      return updatedRule;
    });
  }

  async pauseRule(
    tenantId: number,
    ruleId: number,
    operator: ScheduleOperatorMeta,
  ) {
    return this.updateRule(tenantId, ruleId, { status: 'PAUSED' }, operator);
  }

  async resumeRule(
    tenantId: number,
    ruleId: number,
    operator: ScheduleOperatorMeta,
  ) {
    const rule = await this.prisma.scheduleSeriesRule.findFirst({
      where: { id: ruleId, tenantId },
      select: { id: true, status: true },
    });

    if (!rule) {
      throw new NotFoundException('Schedule series rule not found');
    }

    if (rule.status === 'ENDED') {
      throw new BadRequestException('Ended rule cannot be resumed');
    }

    return this.updateRule(tenantId, ruleId, { status: 'ACTIVE' }, operator);
  }

  async createException(
    tenantId: number,
    dto: CreateScheduleExceptionDto,
    operator: ScheduleOperatorMeta,
  ) {
    const rule = await this.ensureRule(tenantId, dto.seriesRuleId);
    const schedule = await this.resolveScheduleForRule(
      tenantId,
      dto.seriesRuleId,
      dto.targetDate,
      dto.scheduleId,
    );

    return this.applyException(
      tenantId,
      rule,
      schedule,
      {
        actionType: dto.actionType,
        newCoachId: dto.newCoachId,
        newResourceId: dto.newResourceId,
        newStartTime: dto.newStartTime ? new Date(dto.newStartTime) : undefined,
        newEndTime: dto.newEndTime ? new Date(dto.newEndTime) : undefined,
        reason: dto.reason,
      },
      operator,
    );
  }

  async updateException(
    tenantId: number,
    exceptionId: number,
    dto: UpdateScheduleExceptionDto,
    operator: ScheduleOperatorMeta,
  ) {
    const existing = await this.prisma.scheduleExceptionRule.findFirst({
      where: { id: exceptionId, tenantId },
      include: {
        seriesRule: true,
      },
    });

    if (!existing) {
      throw new NotFoundException('Schedule exception not found');
    }

    const schedule = await this.resolveScheduleForRule(
      tenantId,
      existing.seriesRuleId,
      existing.targetDate.toISOString(),
      existing.scheduleId || undefined,
    );

    return this.applyException(
      tenantId,
      existing.seriesRule,
      schedule,
      {
        actionType: dto.actionType || existing.actionType,
        newCoachId:
          dto.newCoachId !== undefined ? dto.newCoachId : existing.newCoachId ?? undefined,
        newResourceId:
          dto.newResourceId !== undefined
            ? dto.newResourceId
            : existing.newResourceId ?? undefined,
        newStartTime:
          dto.newStartTime !== undefined
            ? new Date(dto.newStartTime)
            : existing.newStartTime ?? undefined,
        newEndTime:
          dto.newEndTime !== undefined
            ? new Date(dto.newEndTime)
            : existing.newEndTime ?? undefined,
        reason: dto.reason !== undefined ? dto.reason : existing.reason || undefined,
      },
      operator,
      existing.id,
    );
  }

  async removeException(
    tenantId: number,
    exceptionId: number,
    operator: ScheduleOperatorMeta,
  ) {
    const existing = await this.prisma.scheduleExceptionRule.findFirst({
      where: { id: exceptionId, tenantId },
      include: {
        seriesRule: {
          include: {
            course: {
              select: { id: true, allowedCoachIds: true },
            },
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException('Schedule exception not found');
    }

    const schedule = await this.resolveScheduleForRule(
      tenantId,
      existing.seriesRuleId,
      existing.targetDate.toISOString(),
      existing.scheduleId || undefined,
    );

    const baselineStart = this.mergeDateAndClock(
      existing.targetDate,
      existing.seriesRule.startTime,
    );
    const baselineEnd = this.mergeDateAndClock(
      existing.targetDate,
      existing.seriesRule.endTime,
    );

    await this.schedulePolicyService.assertScheduleAllowed(
      tenantId,
      existing.seriesRule.coachId,
      baselineStart,
      baselineEnd,
    );

    const hasConflict = await this.hasScheduleConflict(
      tenantId,
      existing.seriesRule.coachId,
      baselineStart,
      baselineEnd,
      existing.seriesRule.resourceId ?? null,
      schedule.id,
    );

    if (hasConflict) {
      throw new BadRequestException('Baseline schedule conflicts with existing schedule');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.courseSchedule.update({
        where: { id: schedule.id },
        data: {
          coachId: existing.seriesRule.coachId,
          resourceId: existing.seriesRule.resourceId ?? null,
          startTime: baselineStart,
          endTime: baselineEnd,
          location: existing.seriesRule.location ?? null,
          maxStudents: existing.seriesRule.maxStudents,
          status: 'SCHEDULED',
        },
      });

      await this.createScheduleChangeLog(
        tx,
        schedule,
        {
          actionType:
            existing.actionType === 'SUBSTITUTE' ? 'SUBSTITUTE' : 'RESCHEDULE',
          scope: 'single',
          reason: 'Revoke schedule exception',
          operator,
        },
        {
          ...schedule,
          coachId: existing.seriesRule.coachId,
          resourceId: existing.seriesRule.resourceId ?? null,
          startTime: baselineStart,
          endTime: baselineEnd,
          location: existing.seriesRule.location ?? null,
        },
      );

      return tx.scheduleExceptionRule.update({
        where: { id: exceptionId },
        data: { status: 'REVOKED' },
      });
    });
  }

  private async applyException(
    tenantId: number,
    rule: any,
    schedule: any,
    payload: {
      actionType: 'CANCEL' | 'RESCHEDULE' | 'SUBSTITUTE' | 'CHANGE_RESOURCE';
      newCoachId?: number;
      newResourceId?: number;
      newStartTime?: Date;
      newEndTime?: Date;
      reason?: string;
    },
    operator: ScheduleOperatorMeta,
    existingExceptionId?: number,
  ) {
    if (payload.actionType === 'SUBSTITUTE' && !payload.newCoachId) {
      throw new BadRequestException('Substitute action requires new coach');
    }

    if (payload.actionType === 'CHANGE_RESOURCE' && payload.newResourceId === undefined) {
      throw new BadRequestException('Change resource action requires new resource');
    }

    if (
      payload.actionType === 'RESCHEDULE' &&
      (!payload.newStartTime || !payload.newEndTime)
    ) {
      throw new BadRequestException('Reschedule action requires new time range');
    }

    return this.prisma.$transaction(async (tx) => {
      if (payload.actionType === 'CANCEL') {
        const impactedBookings = await this.scheduleNotificationService.findActiveBookings(
          tx,
          tenantId,
          schedule.id,
        );
        await this.cancelScheduleBookings(tx, schedule.id, payload.reason || 'Schedule cancelled');
        const updated = await tx.courseSchedule.update({
          where: { id: schedule.id },
          data: { status: 'CANCELLED' },
        });
        const changeLog = await this.createScheduleChangeLog(
          tx,
          schedule,
          {
            actionType: 'SUSPEND',
            scope: 'single',
            reason: payload.reason,
            operator,
          },
          updated,
        );
        await this.scheduleNotificationService.createForScheduleChange(tx, {
          tenantId,
          scheduleId: schedule.id,
          changeLogId: changeLog.id,
          actionType: 'SUSPEND',
          scope: 'single',
          reason: payload.reason,
          beforeStartTime: schedule.startTime,
          afterStartTime: updated.startTime,
          beforeEndTime: schedule.endTime,
          afterEndTime: updated.endTime,
          beforeCoachId: schedule.coachId,
          afterCoachId: updated.coachId,
          bookings: impactedBookings,
        });
      } else {
        const nextCoachId = payload.newCoachId ?? schedule.coachId;
        const nextResourceId =
          payload.newResourceId !== undefined
            ? payload.newResourceId ?? null
            : schedule.resourceId ?? null;
        const nextStartTime = payload.newStartTime ?? schedule.startTime;
        const nextEndTime = payload.newEndTime ?? schedule.endTime;

        if (payload.newCoachId) {
          await this.ensureCoachExists(tenantId, payload.newCoachId);
          this.assertCoachCanTeachCourse(rule.course, payload.newCoachId);
        }

        if (payload.newResourceId) {
          await this.ensureResourceExists(tenantId, payload.newResourceId);
        }

        await this.schedulePolicyService.assertScheduleAllowed(
          tenantId,
          nextCoachId,
          nextStartTime,
          nextEndTime,
        );

        const hasConflict = await this.hasScheduleConflict(
          tenantId,
          nextCoachId,
          nextStartTime,
          nextEndTime,
          nextResourceId,
          schedule.id,
        );

        if (hasConflict) {
          throw new BadRequestException('Schedule conflict detected');
        }

        const updated = await tx.courseSchedule.update({
          where: { id: schedule.id },
          data: {
            coachId: nextCoachId,
            resourceId: nextResourceId,
            startTime: nextStartTime,
            endTime: nextEndTime,
            status: 'SCHEDULED',
          },
        });
        const changeLog = await this.createScheduleChangeLog(
          tx,
          schedule,
          {
            actionType:
              payload.actionType === 'SUBSTITUTE' ? 'SUBSTITUTE' : 'RESCHEDULE',
            scope: 'single',
            reason: payload.reason,
            operator,
          },
          updated,
        );
        await this.scheduleNotificationService.createForScheduleChange(tx, {
          tenantId,
          scheduleId: schedule.id,
          changeLogId: changeLog.id,
          actionType:
            payload.actionType === 'SUBSTITUTE' ? 'SUBSTITUTE' : 'RESCHEDULE',
          scope: 'single',
          reason: payload.reason,
          beforeStartTime: schedule.startTime,
          afterStartTime: updated.startTime,
          beforeEndTime: schedule.endTime,
          afterEndTime: updated.endTime,
          beforeCoachId: schedule.coachId,
          afterCoachId: updated.coachId,
        });
      }

      const data = {
        targetDate: this.toDateOnly(schedule.startTime),
        actionType: payload.actionType,
        newCoachId: payload.newCoachId ?? null,
        newResourceId:
          payload.newResourceId !== undefined ? payload.newResourceId ?? null : null,
        newStartTime: payload.newStartTime ?? null,
        newEndTime: payload.newEndTime ?? null,
        reason: payload.reason || null,
        status: 'ACTIVE' as const,
        createdBy: operator.id,
        createdRole: operator.role,
      };

      if (existingExceptionId) {
        return tx.scheduleExceptionRule.update({
          where: { id: existingExceptionId },
          data,
        });
      }

      return tx.scheduleExceptionRule.create({
        data: {
          tenantId,
          seriesRuleId: rule.id,
          scheduleId: schedule.id,
          ...data,
        },
      });
    });
  }

  private async buildExistingExceptionPayload(
    tenantId: number,
    exceptionId: number | undefined,
    dto: PreviewScheduleSeriesRuleChangeDto,
    schedule: any,
    ruleId: number,
  ) {
    if (!exceptionId) {
      throw new BadRequestException('Preview update exception requires exception id');
    }

    const existing = await this.prisma.scheduleExceptionRule.findFirst({
      where: { id: exceptionId, tenantId, seriesRuleId: ruleId },
    });

    if (!existing) {
      throw new NotFoundException('Schedule exception not found');
    }

    return {
      actionType: dto.exceptionActionType || existing.actionType,
      newCoachId: dto.newCoachId !== undefined ? dto.newCoachId : existing.newCoachId ?? undefined,
      newResourceId:
        dto.newResourceId !== undefined ? dto.newResourceId : existing.newResourceId ?? undefined,
      newStartTime:
        dto.newStartTime !== undefined
          ? new Date(dto.newStartTime)
          : existing.newStartTime ?? undefined,
      newEndTime:
        dto.newEndTime !== undefined
          ? new Date(dto.newEndTime)
          : existing.newEndTime ?? undefined,
      reason: dto.reason !== undefined ? dto.reason : existing.reason || undefined,
      scheduleId: schedule.id,
    };
  }

  private async collectExceptionValidationErrors(
    tenantId: number,
    rule: any,
    schedule: any,
    payload: {
      actionType: 'CANCEL' | 'RESCHEDULE' | 'SUBSTITUTE' | 'CHANGE_RESOURCE';
      newCoachId?: number;
      newResourceId?: number;
      newStartTime?: Date;
      newEndTime?: Date;
    },
  ) {
    const errors: string[] = [];

    try {
      if (payload.actionType === 'SUBSTITUTE' && !payload.newCoachId) {
        errors.push('代课必须选择新教练');
        return errors;
      }

      if (payload.actionType === 'CHANGE_RESOURCE' && payload.newResourceId === undefined) {
        errors.push('换教室必须选择新资源');
        return errors;
      }

      if (payload.actionType === 'RESCHEDULE' && (!payload.newStartTime || !payload.newEndTime)) {
        errors.push('调课必须填写新的时间段');
        return errors;
      }

      if (payload.actionType === 'CANCEL') {
        return errors;
      }

      const nextCoachId = payload.newCoachId ?? schedule.coachId;
      const nextResourceId =
        payload.newResourceId !== undefined ? payload.newResourceId ?? null : schedule.resourceId ?? null;
      const nextStartTime = payload.newStartTime ?? schedule.startTime;
      const nextEndTime = payload.newEndTime ?? schedule.endTime;

      await this.collectValidationErrorsForSchedule(
        tenantId,
        rule,
        schedule,
        {
          nextCoachId,
          nextResourceId,
          nextStartTime,
          nextEndTime,
        },
        errors,
      );
    } catch (error: any) {
      errors.push(error?.message || '规则预览校验失败');
    }

    return errors;
  }

  private async collectValidationErrorsForSchedule(
    tenantId: number,
    rule: any,
    schedule: any,
    next: {
      nextCoachId: number;
      nextResourceId?: number | null;
      nextStartTime: Date;
      nextEndTime: Date;
    },
    errors: string[] = [],
  ) {
    try {
      if (next.nextCoachId !== schedule.coachId) {
        await this.ensureCoachExists(tenantId, next.nextCoachId);
        this.assertCoachCanTeachCourse(rule.course || rule.seriesRule?.course, next.nextCoachId);
      }

      if (next.nextResourceId) {
        await this.ensureResourceExists(tenantId, next.nextResourceId);
      }

      await this.schedulePolicyService.assertScheduleAllowed(
        tenantId,
        next.nextCoachId,
        next.nextStartTime,
        next.nextEndTime,
      );

      const hasConflict = await this.hasScheduleConflict(
        tenantId,
        next.nextCoachId,
        next.nextStartTime,
        next.nextEndTime,
        next.nextResourceId,
        schedule.id,
      );

      if (hasConflict) {
        errors.push('该变更会与现有排课发生教练或资源冲突');
      }
    } catch (error: any) {
      errors.push(error?.message || '规则预览校验失败');
    }

    return errors;
  }

  private async getBookingImpactSummary(tenantId: number, scheduleIds: number[]) {
    if (!scheduleIds.length) {
      return {
        affectedBookings: 0,
        affectedWaitlists: 0,
        notifyUsers: 0,
        totalRecords: 0,
      };
    }

    const rows = await this.prisma.booking.findMany({
      where: {
        tenantId,
        scheduleId: { in: scheduleIds },
        status: { not: 'CANCELLED' },
      },
      select: {
        userId: true,
        status: true,
      },
    });

    return {
      affectedBookings: rows.filter((item) => item.status !== 'WAITLIST').length,
      affectedWaitlists: rows.filter((item) => item.status === 'WAITLIST').length,
      notifyUsers: new Set(rows.map((item) => item.userId)).size,
      totalRecords: rows.length,
    };
  }

  private async ensureRule(tenantId: number, ruleId: number) {
    const rule = await this.prisma.scheduleSeriesRule.findFirst({
      where: { id: ruleId, tenantId },
      include: {
        course: {
          select: { id: true, allowedCoachIds: true },
        },
      },
    });

    if (!rule) {
      throw new NotFoundException('Schedule series rule not found');
    }

    return rule;
  }

  private async resolveScheduleForRule(
    tenantId: number,
    ruleId: number,
    targetDate: string,
    scheduleId?: number,
  ) {
    if (scheduleId) {
      const schedule = await this.prisma.courseSchedule.findFirst({
        where: {
          id: scheduleId,
          tenantId,
          series: { is: { ruleId } },
        },
      });

      if (!schedule) {
        throw new NotFoundException('Schedule instance not found');
      }

      return schedule;
    }

    const start = this.toDateOnly(new Date(targetDate));
    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    const schedule = await this.prisma.courseSchedule.findFirst({
      where: {
        tenantId,
        series: { is: { ruleId } },
        startTime: { gte: start, lt: end },
      },
      orderBy: { startTime: 'asc' },
    });

    if (!schedule) {
      throw new NotFoundException('Schedule instance not found');
    }

    return schedule;
  }

  private async ensureCoachExists(tenantId: number, coachId: number) {
    const coach = await this.prisma.coach.findFirst({
      where: { id: coachId, tenantId, status: 1 },
    });

    if (!coach) {
      throw new NotFoundException('Coach not found');
    }

    return coach;
  }

  private async ensureResourceExists(tenantId: number, resourceId: number) {
    const resource = await this.prisma.scheduleResource.findFirst({
      where: { id: resourceId, tenantId, status: 1 },
    });

    if (!resource) {
      throw new NotFoundException('Schedule resource not found');
    }

    return resource;
  }

  private parseAllowedCoachIds(value?: string | null) {
    if (!value) {
      return [] as number[];
    }

    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed)
        ? parsed.map((item) => Number(item)).filter((item) => Number.isInteger(item) && item > 0)
        : [];
    } catch {
      return [];
    }
  }

  private parseWeekdays(value: string) {
    return String(value || '')
      .split(',')
      .map((item) => Number(item))
      .filter((item) => Number.isInteger(item) && item >= 0 && item <= 6)
      .filter((item, index, list) => list.indexOf(item) === index)
      .sort((a, b) => a - b);
  }

  private generateScheduleDates(
    startDate: Date,
    endDate: Date,
    weekdays: number[],
    startClock: string,
    endClock: string,
  ) {
    const enabled = new Set(weekdays);
    const cursor = this.toDateOnly(startDate);
    const end = this.toDateOnly(endDate);
    const result: Array<{ startTime: Date; endTime: Date }> = [];

    while (cursor <= end) {
      if (enabled.has(cursor.getDay())) {
        const startTime = this.mergeDateAndClock(cursor, startClock);
        const endTime = this.mergeDateAndClock(cursor, endClock);
        if (endTime <= startTime) {
          throw new BadRequestException('End time must be later than start time');
        }
        result.push({ startTime, endTime });
      }
      cursor.setDate(cursor.getDate() + 1);
    }

    return result;
  }

  private assertCoachCanTeachCourse(course: any, coachId: number) {
    const allowedCoachIds = this.parseAllowedCoachIds(course?.allowedCoachIds);
    if (!allowedCoachIds.length) {
      return;
    }

    if (!allowedCoachIds.includes(coachId)) {
      throw new BadRequestException('Coach is not allowed for this course');
    }
  }

  private async hasScheduleConflict(
    tenantId: number,
    coachId: number,
    startTime: Date,
    endTime: Date,
    resourceId?: number | null,
    excludeScheduleId?: number,
  ) {
    const coachConflict = await this.prisma.courseSchedule.count({
      where: {
        tenantId,
        coachId,
        ...(excludeScheduleId ? { id: { not: excludeScheduleId } } : {}),
        status: { notIn: ['CANCELLED', 'COMPLETED'] },
        startTime: { lt: endTime },
        endTime: { gt: startTime },
      },
    });

    if (coachConflict > 0) {
      return true;
    }

    if (!resourceId) {
      return false;
    }

    const resourceConflict = await this.prisma.courseSchedule.count({
      where: {
        tenantId,
        resourceId,
        ...(excludeScheduleId ? { id: { not: excludeScheduleId } } : {}),
        status: { notIn: ['CANCELLED', 'COMPLETED'] },
        startTime: { lt: endTime },
        endTime: { gt: startTime },
      },
    });

    return resourceConflict > 0;
  }

  private async cancelScheduleBookings(
    tx: RuleTx,
    scheduleId: number,
    reason: string,
  ) {
    await tx.booking.updateMany({
      where: {
        scheduleId,
        status: { in: ['PENDING', 'CONFIRMED', 'WAITLIST'] },
      },
      data: {
        status: 'CANCELLED',
        cancelReason: reason,
        cancelledAt: new Date(),
      },
    });
  }

  private async createScheduleChangeLog(
    tx: RuleTx,
    before: any,
    meta: {
      actionType: 'RESCHEDULE' | 'SUBSTITUTE' | 'SUSPEND';
      scope: string;
      reason?: string;
      operator: ScheduleOperatorMeta;
    },
    after: any,
  ) {
    return tx.scheduleChangeLog.create({
      data: {
        tenantId: before.tenantId,
        scheduleId: before.id,
        seriesId: before.seriesId ?? null,
        actionType: meta.actionType,
        scope: meta.scope,
        reason: meta.reason,
        operatorRole: meta.operator.role,
        operatorId: meta.operator.id,
        beforeCoachId: before.coachId ?? null,
        afterCoachId: after?.coachId ?? before.coachId ?? null,
        beforeStartTime: before.startTime ?? null,
        afterStartTime: after?.startTime ?? before.startTime ?? null,
        beforeEndTime: before.endTime ?? null,
        afterEndTime: after?.endTime ?? before.endTime ?? null,
        beforeLocation: before.location ?? null,
        afterLocation: after?.location ?? before.location ?? null,
      },
    });
  }

  private mergeDateAndClock(baseDate: string | Date, clock: string) {
    const date = baseDate instanceof Date ? new Date(baseDate) : new Date(baseDate);
    const [hour, minute] = clock.split(':').map(Number);
    date.setHours(hour || 0, minute || 0, 0, 0);
    return date;
  }

  private formatLocalDateTime(value: Date) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    const hours = String(value.getHours()).padStart(2, '0');
    const minutes = String(value.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  }

  private getPreviousDate(value: Date) {
    const date = this.toDateOnly(value);
    date.setDate(date.getDate() - 1);
    return date;
  }

  private toDateOnly(value: Date) {
    const date = new Date(value);
    date.setHours(0, 0, 0, 0);
    return date;
  }
}
