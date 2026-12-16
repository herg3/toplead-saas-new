import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PublicCacheService } from '../../common/redis/public-cache.service';
import { resolveTenantStoreId } from '../store/store-resolver';
import { PrismaService } from '../../prisma/prisma.service';
import { SchedulePolicyService } from '../schedule-policy/schedule-policy.service';
import { ScheduleNotificationService } from '../schedule-notification/schedule-notification.service';
import { ScheduleSeriesRuleService } from '../schedule-series-rule/schedule-series-rule.service';
import { UploadService } from '../upload/upload.service';
import {
  BatchCreateScheduleDto,
  CreateCourseDto,
  CreateScheduleDto,
  PreviewScheduleChangeDto,
  QueryCourseDto,
  QueryScheduleConflictDto,
  QueryScheduleDashboardDto,
  QueryScheduleDto,
  QueryScheduleTimelineDto,
  UpdateCourseDto,
  UpdateScheduleDto,
} from './dto';

type ScopedScheduleUpdate = {
  id: number;
  coachId: number;
  resourceId: number | null;
  startTime: Date;
  endTime: Date;
  location: string | null;
  maxStudents: number;
  status: string;
};

type ScheduleOperator = {
  role: 'OWNER' | 'COACH';
  id: number;
};

type ScheduleActionType = 'RESCHEDULE' | 'SUBSTITUTE' | 'SUSPEND';

type ScheduleConflictType = 'COACH' | 'RESOURCE';

type ScheduleConflictRecord = {
  type: ScheduleConflictType;
  date: string;
  overlapStart: Date;
  overlapEnd: Date;
  coachId?: number;
  coachName?: string;
  resourceId?: number | null;
  resourceName?: string | null;
  schedules: any[];
};

@Injectable()
export class CourseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly publicCacheService: PublicCacheService,
    private readonly schedulePolicyService: SchedulePolicyService,
    private readonly scheduleNotificationService: ScheduleNotificationService,
    private readonly scheduleSeriesRuleService: ScheduleSeriesRuleService,
    private readonly uploadService: UploadService,
  ) {}

  async findAll(tenantId: number, query: QueryCourseDto) {
    const { keyword, type, status, coachId, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;

    const where: Prisma.CourseWhereInput = { tenantId };

    if (keyword) {
      where.OR = [
        { name: { contains: keyword } },
        { description: { contains: keyword } },
      ];
    }
    if (type) {
      where.type = type as any;
    }
    if (status !== undefined) {
      where.status = status;
    }
    if (coachId) {
      where.coachId = coachId;
    }

    const [list, total] = await Promise.all([
      this.prisma.course.findMany({
        where,
        include: {
          coach: {
            select: { id: true, name: true, avatar: true },
          },
          _count: {
            select: { schedules: true },
          },
        },
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.course.count({ where }),
    ]);

    return {
      list: list.map((course) => ({
        ...course,
        allowedCoachIds: this.parseAllowedCoachIds(course.allowedCoachIds),
        scheduleCount: course._count.schedules,
        _count: undefined,
      })),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async findOne(tenantId: number, courseId: number) {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, tenantId },
      include: {
        coach: {
          select: { id: true, name: true, avatar: true, phone: true },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('课程不存在');
    }

    const [scheduleStats, bookingStats] = await Promise.all([
      this.prisma.courseSchedule.groupBy({
        by: ['status'],
        where: { courseId, tenantId },
        _count: true,
      }),
      this.prisma.booking.aggregate({
        where: {
          schedule: { courseId, tenantId },
        },
        _count: true,
      }),
    ]);

    return {
      ...course,
      allowedCoachIds: this.parseAllowedCoachIds(course.allowedCoachIds),
      stats: {
        schedules: scheduleStats.reduce(
          (acc, item) => {
            acc[item.status] = item._count;
            acc.total += item._count;
            return acc;
          },
          { total: 0 } as Record<string, number>,
        ),
        bookings: bookingStats._count,
      },
    };
  }

  async create(tenantId: number, dto: CreateCourseDto) {
    if (dto.coachId) {
      await this.ensureCoachExists(tenantId, dto.coachId);
    }
    await this.ensureAllowedCoachIds(tenantId, dto.allowedCoachIds);

    const course = await this.prisma.course.create({
      data: {
        tenantId,
        name: dto.name,
        description: dto.description,
        coverImage: dto.coverImage,
        duration: dto.duration,
        maxStudents: dto.maxStudents,
        price: dto.price as any,
        type: dto.type as any,
        difficulty: dto.difficulty || 1,
        coachId: dto.coachId,
        allowedCoachIds: this.stringifyAllowedCoachIds(dto.allowedCoachIds, dto.coachId),
        status: 1,
      },
    });
    await this.publicCacheService.invalidateCoursePublic(tenantId);
    return course;
  }

  async update(tenantId: number, courseId: number, dto: UpdateCourseDto) {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, tenantId },
    });

    if (!course) {
      throw new NotFoundException('课程不存在');
    }

    if (dto.coachId) {
      await this.ensureCoachExists(tenantId, dto.coachId);
    }
    await this.ensureAllowedCoachIds(tenantId, dto.allowedCoachIds);

    const data: Record<string, unknown> = { ...dto } as any;
    if (dto.allowedCoachIds !== undefined || dto.coachId !== undefined) {
      data.allowedCoachIds = this.stringifyAllowedCoachIds(
        dto.allowedCoachIds !== undefined
          ? dto.allowedCoachIds
          : this.parseAllowedCoachIds(course.allowedCoachIds),
        dto.coachId !== undefined ? dto.coachId : course.coachId ?? undefined,
      );
    }

    const updatedCourse = await this.prisma.course.update({
      where: { id: courseId },
      data: data as any,
    });
    await this.publicCacheService.invalidateCoursePublic(tenantId);
    return updatedCourse;
  }

  async remove(tenantId: number, courseId: number) {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, tenantId },
    });

    if (!course) {
      throw new NotFoundException('课程不存在');
    }

    const removedCourse = await this.prisma.course.update({
      where: { id: courseId },
      data: { status: 0 },
    });
    await this.publicCacheService.invalidateCoursePublic(tenantId);
    return removedCourse;
  }

  async getSchedules(tenantId: number, query: QueryScheduleDto) {
    const {
      courseId,
      coachId,
      resourceId,
      startDate,
      endDate,
      status,
      page = 1,
      pageSize = 50,
    } = query;
    const skip = (page - 1) * pageSize;

    const where: Prisma.CourseScheduleWhereInput = {
      tenantId,
      course: { status: 1 },
    };

    if (courseId) {
      where.courseId = courseId;
    }
    if (coachId) {
      where.coachId = coachId;
    }
    if (resourceId) {
      where.resourceId = resourceId;
    }
    if (startDate) {
      where.startTime = { gte: new Date(startDate) };
    }
    if (endDate) {
      where.startTime = { ...(where.startTime as any), lte: new Date(endDate) };
    }
    if (status) {
      where.status = status as any;
    }

    const [list, total] = await Promise.all([
      this.prisma.courseSchedule.findMany({
        where,
        include: {
          course: {
            select: { id: true, name: true, coverImage: true, type: true, duration: true },
          },
          coach: {
            select: { id: true, name: true, avatar: true },
          },
          resource: {
            select: { id: true, name: true, type: true, capacity: true },
          },
        },
        skip,
        take: pageSize,
        orderBy: { startTime: 'asc' },
      }),
      this.prisma.courseSchedule.count({ where }),
    ]);

    return {
      list,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async getScheduleDashboard(tenantId: number, query: QueryScheduleDashboardDto) {
    const range = this.resolveDateRange(query.startDate, query.endDate, 6);
    const schedules = await this.findOperationalSchedules(tenantId, {
      ...range,
      coachId: query.coachId,
      courseId: query.courseId,
      resourceId: query.resourceId,
    });

    const waitlistCounts = await this.getWaitlistCountsByScheduleIds(schedules.map((item) => item.id));
    const { conflicts, conflictScheduleIds } = this.detectScheduleConflicts(schedules);
    const todayRange = this.resolveDateRange(this.toDateLabel(new Date()), this.toDateLabel(new Date()), 0);
    const todaySchedules = schedules.filter(
      (item) => item.startTime >= todayRange.startDate && item.startTime <= todayRange.endDate,
    );
    const hotspots = schedules
      .map((item) => this.enrichScheduleOperationalFlags(item, waitlistCounts, conflictScheduleIds))
      .sort((left, right) => {
        const scoreDiff =
          this.getScheduleHotScore(right) - this.getScheduleHotScore(left);
        if (scoreDiff !== 0) {
          return scoreDiff;
        }
        return left.startTime.getTime() - right.startTime.getTime();
      })
      .slice(0, 8);

    const coachLoadMap = new Map<
      number,
      { coachId: number; coachName: string; avatar?: string | null; scheduleCount: number; bookedCount: number; fullCount: number }
    >();
    const resourceLoadMap = new Map<
      number,
      { resourceId: number; resourceName: string; type?: string | null; scheduleCount: number; bookedCount: number; capacity: number }
    >();

    schedules.forEach((item) => {
      const waitlistCount = waitlistCounts.get(item.id) || 0;
      const maxStudents = item.maxStudents || 0;
      const coachEntry = coachLoadMap.get(item.coachId) || {
        coachId: item.coachId,
        coachName: item.coach?.name || `Coach #${item.coachId}`,
        avatar: item.coach?.avatar || null,
        scheduleCount: 0,
        bookedCount: 0,
        fullCount: 0,
      };
      coachEntry.scheduleCount += 1;
      coachEntry.bookedCount += item.bookedCount || 0;
      coachEntry.fullCount += maxStudents > 0 && (item.bookedCount || 0) >= maxStudents ? 1 : 0;
      coachLoadMap.set(item.coachId, coachEntry);

      if (item.resourceId) {
        const resourceEntry = resourceLoadMap.get(item.resourceId) || {
          resourceId: item.resourceId,
          resourceName: item.resource?.name || `Resource #${item.resourceId}`,
          type: item.resource?.type || null,
          scheduleCount: 0,
          bookedCount: 0,
          capacity: item.resource?.capacity || 0,
        };
        resourceEntry.scheduleCount += 1;
        resourceEntry.bookedCount += (item.bookedCount || 0) + waitlistCount;
        resourceLoadMap.set(item.resourceId, resourceEntry);
      }
    });

    const notificationCount = schedules.length
      ? await this.prisma.scheduleNotificationTask.count({
          where: {
            tenantId,
            scheduleId: { in: schedules.map((item) => item.id) },
            status: 'PENDING',
          },
        })
      : 0;

    const [activeRules, pausedRules, exceptionCount] = await Promise.all([
      this.prisma.scheduleSeriesRule.count({
        where: {
          tenantId,
          status: 'ACTIVE',
        },
      }),
      this.prisma.scheduleSeriesRule.count({
        where: {
          tenantId,
          status: 'PAUSED',
        },
      }),
      this.prisma.scheduleExceptionRule.count({
        where: {
          tenantId,
          targetDate: {
            gte: range.startDate,
            lte: range.endDate,
          },
          status: { not: 'REVOKED' },
        },
      }),
    ]);

    return {
      startDate: this.toDateLabel(range.startDate),
      endDate: this.toDateLabel(range.endDate),
      summary: {
        totalSchedules: schedules.length,
        todaySchedules: todaySchedules.length,
        fullSchedules: schedules.filter((item) => (item.bookedCount || 0) >= (item.maxStudents || 0)).length,
        waitlistSchedules: schedules.filter((item) => (waitlistCounts.get(item.id) || 0) > 0).length,
        conflictSchedules: conflictScheduleIds.size,
        conflictCount: conflicts.length,
        pendingNotifications: notificationCount,
        activeRules,
        pausedRules,
        exceptionCount,
      },
      hotspots,
      coachLoad: Array.from(coachLoadMap.values())
        .sort((left, right) => {
          if (right.scheduleCount !== left.scheduleCount) {
            return right.scheduleCount - left.scheduleCount;
          }
          return right.bookedCount - left.bookedCount;
        })
        .slice(0, 8),
      resourceLoad: Array.from(resourceLoadMap.values())
        .map((item) => ({
          ...item,
          utilizationRate:
            item.capacity && item.capacity > 0
              ? Number(((item.bookedCount / item.capacity) * 100).toFixed(1))
              : 0,
        }))
        .sort((left, right) => {
          if (right.scheduleCount !== left.scheduleCount) {
            return right.scheduleCount - left.scheduleCount;
          }
          return right.utilizationRate - left.utilizationRate;
        })
        .slice(0, 8),
      conflicts: conflicts.slice(0, 6).map((item) => this.mapConflictRecord(item)),
    };
  }

  async getScheduleTimeline(tenantId: number, query: QueryScheduleTimelineDto) {
    const range = this.resolveTimelineRange(query);
    const schedules = await this.findOperationalSchedules(tenantId, {
      ...range,
      coachId: query.coachId,
      courseId: query.courseId,
      resourceId: query.resourceId,
      status: query.status,
    });
    const waitlistCounts = await this.getWaitlistCountsByScheduleIds(schedules.map((item) => item.id));
    const { conflictScheduleIds } = this.detectScheduleConflicts(schedules);

    const grouped = new Map<string, any[]>();
    schedules.forEach((item) => {
      const key = this.toDateLabel(item.startTime);
      const list = grouped.get(key) || [];
      list.push(this.enrichScheduleOperationalFlags(item, waitlistCounts, conflictScheduleIds));
      grouped.set(key, list);
    });

    const dates = this.buildDateKeys(range.startDate, range.endDate);
    const groups = dates.map((date) => ({
      date,
      schedules: (grouped.get(date) || []).sort(
        (left, right) => left.startTime.getTime() - right.startTime.getTime(),
      ),
    }));

    return {
      view: query.view || 'week',
      startDate: this.toDateLabel(range.startDate),
      endDate: this.toDateLabel(range.endDate),
      summary: {
        totalSchedules: schedules.length,
        fullSchedules: schedules.filter((item) => (item.bookedCount || 0) >= (item.maxStudents || 0)).length,
        waitlistSchedules: schedules.filter((item) => (waitlistCounts.get(item.id) || 0) > 0).length,
        conflictSchedules: conflictScheduleIds.size,
      },
      groups,
    };
  }

  async getScheduleConflicts(tenantId: number, query: QueryScheduleConflictDto) {
    const range = this.resolveDateRange(query.startDate, query.endDate, 29);
    const schedules = await this.findOperationalSchedules(tenantId, {
      ...range,
      coachId: query.coachId,
      courseId: query.courseId,
      resourceId: query.resourceId,
    });
    const detected = this.detectScheduleConflicts(schedules).conflicts;
    const filtered = detected.filter((item) => {
      if (query.type && item.type !== query.type) {
        return false;
      }
      return true;
    });

    const page = query.page || 1;
    const pageSize = query.pageSize || 20;
    const startIndex = (page - 1) * pageSize;
    const list = filtered.slice(startIndex, startIndex + pageSize).map((item) => this.mapConflictRecord(item));

    return {
      startDate: this.toDateLabel(range.startDate),
      endDate: this.toDateLabel(range.endDate),
      total: filtered.length,
      page,
      pageSize,
      totalPages: Math.ceil(filtered.length / pageSize) || 1,
      summary: {
        coachConflicts: filtered.filter((item) => item.type === 'COACH').length,
        resourceConflicts: filtered.filter((item) => item.type === 'RESOURCE').length,
        affectedSchedules: new Set(filtered.flatMap((item) => item.schedules.map((schedule) => schedule.id))).size,
      },
      list,
    };
  }

  async getCalendarSchedules(
    tenantId: number,
    year: number,
    month: number,
    coachId?: number,
  ) {
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59);

    const where: Prisma.CourseScheduleWhereInput = {
      tenantId,
      startTime: {
        gte: startDate,
        lte: endDate,
      },
      course: { status: 1 },
    };

    if (coachId) {
      where.coachId = coachId;
    }

    const schedules = await this.prisma.courseSchedule.findMany({
      where,
      include: {
        course: {
          select: { id: true, name: true, coverImage: true, type: true, duration: true, difficulty: true },
        },
        coach: {
          select: { id: true, name: true, avatar: true },
        },
        resource: {
          select: { id: true, name: true, type: true, capacity: true },
        },
      },
      orderBy: { startTime: 'asc' },
    });

    const calendarData: Record<string, typeof schedules> = {};
    schedules.forEach((schedule) => {
      const dateKey = schedule.startTime.toISOString().split('T')[0];
      if (!calendarData[dateKey]) {
        calendarData[dateKey] = [];
      }
      calendarData[dateKey].push(schedule);
    });

    return calendarData;
  }

  async getPublicScheduleById(scheduleId: number, tenantId: number) {
    const schedule = await this.prisma.courseSchedule.findFirst({
      where: { id: scheduleId, tenantId },
      include: {
        course: {
          select: {
            id: true,
            name: true,
            coverImage: true,
            type: true,
            duration: true,
            difficulty: true,
            description: true,
            price: true,
          },
        },
        coach: {
          select: {
            id: true,
            name: true,
            avatar: true,
            introduction: true,
            specialty: true,
          },
        },
        resource: {
          select: { id: true, name: true, type: true, capacity: true },
        },
      },
    });

    if (!schedule) {
      throw new NotFoundException('排课不存在');
    }

    const waitlistCounts = await this.getWaitlistCountsByScheduleIds([schedule.id]);
    return {
      ...schedule,
      coach: schedule.coach
        ? {
            ...schedule.coach,
            avatar: this.uploadService.createResponseSignedUrl(schedule.coach.avatar),
          }
        : schedule.coach,
      waitlistCount: waitlistCounts.get(schedule.id) || 0,
    };
  }

  async getCalendarSchedulesByDateRange(
    tenantId: number,
    startDateStr: string,
    endDateStr: string,
    coachId?: number,
    limit?: number,
    options: { requireScheduleExportEnabled?: boolean } = {},
  ) {
    if (options.requireScheduleExportEnabled) {
      await this.assertScheduleExportEnabled(tenantId);
    }

    const startDate = new Date(startDateStr);
    startDate.setHours(0, 0, 0, 0);

    const endDate = new Date(endDateStr);
    endDate.setHours(23, 59, 59, 999);

    const where: Prisma.CourseScheduleWhereInput = {
      tenantId,
      startTime: {
        gte: startDate,
        lte: endDate,
      },
      status: 'SCHEDULED',
      course: { status: 1 },
    };

    if (coachId) {
      where.coachId = coachId;
    }

    const schedules = await this.prisma.courseSchedule.findMany({
      where,
      include: {
        course: {
          select: { id: true, name: true, coverImage: true, type: true, duration: true, difficulty: true },
        },
        coach: {
          select: { id: true, name: true, avatar: true },
        },
        resource: {
          select: { id: true, name: true, type: true, capacity: true },
        },
      },
      ...(limit && limit > 0 ? { take: limit } : {}),
      orderBy: { startTime: 'asc' },
    });

    const waitlistCounts = await this.getWaitlistCountsByScheduleIds(
      schedules.map((item) => item.id),
    );

    return schedules.map((schedule) => ({
      ...schedule,
      coach: schedule.coach
        ? {
            ...schedule.coach,
            avatar: this.uploadService.createResponseSignedUrl(schedule.coach.avatar),
          }
        : schedule.coach,
      waitlistCount: waitlistCounts.get(schedule.id) || 0,
    }));
  }

  async getCachedPublicScheduleById(scheduleId: number, tenantId: number) {
    return this.publicCacheService.getCourseScheduleDetail(tenantId, scheduleId, () =>
      this.getPublicScheduleById(scheduleId, tenantId),
    );
  }

  async getCachedCalendarSchedulesByDateRange(
    tenantId: number,
    startDateStr: string,
    endDateStr: string,
    coachId?: number,
    limit?: number,
    options: { requireScheduleExportEnabled?: boolean } = {},
  ) {
    if (options.requireScheduleExportEnabled) {
      await this.assertScheduleExportEnabled(tenantId);
    }

    return this.publicCacheService.getCourseScheduleList(
      tenantId,
      {
        startDate: startDateStr,
        endDate: endDateStr,
        coachId,
        limit,
      },
      () => this.getCalendarSchedulesByDateRange(tenantId, startDateStr, endDateStr, coachId, limit),
    );
  }

  private async assertScheduleExportEnabled(tenantId: number) {
    const tenant = await this.prisma.tenant.findFirst({
      where: { id: tenantId, status: 1 },
      select: { scheduleExportEnabled: true },
    });
    if (!tenant?.scheduleExportEnabled) {
      throw new ForbiddenException('当前店铺未开启课表导出功能');
    }
  }

  async createSchedule(tenantId: number, dto: CreateScheduleDto) {
    const course = await this.ensureCourseExists(tenantId, dto.courseId);
    await this.ensureCoachExists(tenantId, dto.coachId);
    if (dto.resourceId) {
      await this.ensureResourceExists(tenantId, dto.resourceId);
    }
    this.assertCoachCanTeachCourse(course, dto.coachId);

    const startTime = new Date(dto.startTime);
    const endTime = new Date(dto.endTime);

    await this.schedulePolicyService.assertScheduleAllowed(
      tenantId,
      dto.coachId,
      startTime,
      endTime,
    );

    const conflict = await this.checkScheduleConflict(
      tenantId,
      dto.coachId,
      startTime,
      endTime,
      dto.resourceId,
    );

    if (conflict) {
      throw new BadRequestException('该时间段的教练或场地资源已冲突');
    }

    const schedule = await this.prisma.courseSchedule.create({
      data: {
        tenantId,
        courseId: dto.courseId,
        coachId: dto.coachId,
        storeId: await resolveTenantStoreId(this.prisma, tenantId),
        resourceId: dto.resourceId,
        startTime,
        endTime,
        location: dto.location,
        maxStudents: dto.maxStudents || course.maxStudents,
        status: 'SCHEDULED',
      },
      include: {
        course: {
          select: { id: true, name: true, coverImage: true, type: true },
        },
        coach: {
          select: { id: true, name: true, avatar: true },
        },
        resource: {
          select: { id: true, name: true, type: true, capacity: true },
        },
      },
    });
    await this.publicCacheService.invalidateCoursePublic(tenantId);
    return schedule;
  }

  async batchCreateSchedule(
    tenantId: number,
    dto: BatchCreateScheduleDto,
    operator: ScheduleOperator = { role: 'OWNER', id: 0 },
  ) {
    const course = await this.ensureCourseExists(tenantId, dto.courseId);
    await this.ensureCoachExists(tenantId, dto.coachId);
    if (dto.resourceId) {
      await this.ensureResourceExists(tenantId, dto.resourceId);
    }
    this.assertCoachCanTeachCourse(course, dto.coachId);

    const candidates = await this.prepareBatchScheduleCandidates(
      tenantId,
      dto.coachId,
      dto.dates,
      dto.startTime,
      dto.endTime,
      dto.resourceId,
    );

    if (!candidates.successful.length) {
      return {
        success: 0,
        failed: candidates.conflicts.length,
        conflicts: candidates.conflicts,
        seriesId: null,
      };
    }

    const weekdays = this.stringifyWeekdays(
      candidates.successful.map((item) => item.startTime),
    );
    const rule = await this.scheduleSeriesRuleService.createRuleSource(this.prisma, {
      tenantId,
      courseId: dto.courseId,
      coachId: dto.coachId,
      resourceId: dto.resourceId,
      name: course.name,
      startDate: candidates.successful[0].startTime,
      endDate: candidates.successful[candidates.successful.length - 1].startTime,
      weekdays,
      startTime: dto.startTime,
      endTime: dto.endTime,
      location: dto.location,
      maxStudents: dto.maxStudents || course.maxStudents,
      operator,
    });

    const series = await this.prisma.scheduleSeries.create({
      data: {
        tenantId,
        courseId: dto.courseId,
        coachId: dto.coachId,
        ruleId: rule.id,
        resourceId: dto.resourceId,
        startDate: candidates.successful[0].startTime,
        endDate: candidates.successful[candidates.successful.length - 1].startTime,
        weekdays,
        startTime: dto.startTime,
        endTime: dto.endTime,
        location: dto.location,
        maxStudents: dto.maxStudents || course.maxStudents,
        status: 1,
      },
    });

    const batchStoreId = await resolveTenantStoreId(this.prisma, tenantId);

    for (const item of candidates.successful) {
      await this.prisma.courseSchedule.create({
        data: {
          tenantId,
          courseId: dto.courseId,
          coachId: dto.coachId,
          storeId: batchStoreId,
          seriesId: series.id,
          resourceId: dto.resourceId,
          startTime: item.startTime,
          endTime: item.endTime,
          location: dto.location,
          maxStudents: dto.maxStudents || course.maxStudents,
          status: 'SCHEDULED',
        },
      });
    }

    await this.publicCacheService.invalidateCoursePublic(tenantId);
    return {
      success: candidates.successful.length,
      failed: candidates.conflicts.length,
      conflicts: candidates.conflicts,
      seriesId: series.id,
    };
  }

  async updateSchedule(
    tenantId: number,
    scheduleId: number,
    dto: UpdateScheduleDto,
    operator: ScheduleOperator = { role: 'OWNER', id: 0 },
  ) {
    const schedule = await this.prisma.courseSchedule.findFirst({
      where: { id: scheduleId, tenantId },
    });

    if (!schedule) {
      throw new NotFoundException('排课不存在');
    }

    if (['COMPLETED', 'CANCELLED'].includes(schedule.status)) {
      throw new BadRequestException('该排课状态不允许修改');
    }

    if (dto.coachId && dto.coachId !== schedule.coachId) {
      await this.ensureCoachExists(tenantId, dto.coachId);
      const course = await this.ensureCourseExists(tenantId, schedule.courseId);
      this.assertCoachCanTeachCourse(course, dto.coachId);
    }

    if (dto.resourceId) {
      await this.ensureResourceExists(tenantId, dto.resourceId);
    }

    const applyScope = dto.applyScope || 'single';
    if (applyScope === 'single' || !schedule.seriesId) {
      return this.updateSingleSchedule(tenantId, scheduleId, schedule, dto, operator);
    }

    if (applyScope === 'future') {
      return this.updateFutureSchedules(tenantId, schedule, dto, operator);
    }

    if (applyScope === 'series') {
      return this.updateSeriesSchedules(tenantId, schedule, dto, operator);
    }

    throw new BadRequestException('不支持的排课修改范围');
  }

  async previewScheduleChange(
    tenantId: number,
    scheduleId: number,
    dto: PreviewScheduleChangeDto,
  ) {
    const schedule = await this.prisma.courseSchedule.findFirst({
      where: { id: scheduleId, tenantId },
    });

    if (!schedule) {
      throw new NotFoundException('排课不存在');
    }

    if (dto.coachId && dto.coachId !== schedule.coachId) {
      await this.ensureCoachExists(tenantId, dto.coachId);
      const course = await this.ensureCourseExists(tenantId, schedule.courseId);
      this.assertCoachCanTeachCourse(course, dto.coachId);
    }

    if (dto.resourceId) {
      await this.ensureResourceExists(tenantId, dto.resourceId);
    }

    const scope = (dto.applyScope || 'single') as 'single' | 'future' | 'series';
    const targets = await this.getScopedSchedules(tenantId, schedule, scope);
    const targetIds = targets.map((item) => item.id);

    const bookings = targetIds.length
      ? await this.prisma.booking.findMany({
          where: {
            tenantId,
            scheduleId: { in: targetIds },
            status: { not: 'CANCELLED' },
          },
          select: {
            userId: true,
            status: true,
          },
        })
      : [];

    const validationErrors =
      dto.actionType === 'SUSPEND'
        ? []
        : await this.collectPreviewValidationErrors(tenantId, targets, dto);

    return {
      actionType: dto.actionType,
      scope,
      seriesId: schedule.seriesId ?? null,
      affectedSchedules: targets.length,
      affectedBookings: bookings.filter((item) => item.status !== 'WAITLIST').length,
      affectedWaitlists: bookings.filter((item) => item.status === 'WAITLIST').length,
      notifyUsers: new Set(bookings.map((item) => item.userId)).size,
      requiresConfirmation: bookings.length > 0,
      canApply: validationErrors.length === 0,
      validationErrors,
    };
  }

  async rescheduleSchedule(
    tenantId: number,
    scheduleId: number,
    dto: UpdateScheduleDto,
    operator: ScheduleOperator = { role: 'OWNER', id: 0 },
  ) {
    return this.updateSchedule(
      tenantId,
      scheduleId,
      { ...dto, actionType: 'RESCHEDULE' },
      operator,
    );
  }

  async substituteSchedule(
    tenantId: number,
    scheduleId: number,
    dto: UpdateScheduleDto,
    operator: ScheduleOperator = { role: 'OWNER', id: 0 },
  ) {
    return this.updateSchedule(
      tenantId,
      scheduleId,
      { ...dto, actionType: 'SUBSTITUTE' },
      operator,
    );
  }

  async suspendSchedule(
    tenantId: number,
    scheduleId: number,
    dto: { applyScope?: 'single' | 'future' | 'series'; reason?: string },
    operator: ScheduleOperator = { role: 'OWNER', id: 0 },
  ) {
    const schedule = await this.prisma.courseSchedule.findFirst({
      where: { id: scheduleId, tenantId },
    });

    if (!schedule) {
      throw new NotFoundException('排课不存在');
    }

    if (['COMPLETED', 'CANCELLED'].includes(schedule.status)) {
      throw new BadRequestException('该排课状态不允许停课');
    }

    const applyScope = dto.applyScope || 'single';
    if (applyScope === 'single' || !schedule.seriesId) {
      await this.cancelSchedule(tenantId, scheduleId, dto.reason, operator);
      return {
        scope: 'single',
        affected: 1,
        seriesId: schedule.seriesId ?? null,
      };
    }

    const targets = await this.prisma.courseSchedule.findMany({
      where: {
        tenantId,
        seriesId: schedule.seriesId,
        ...(applyScope === 'future'
          ? { startTime: { gte: schedule.startTime } }
          : {}),
        status: { notIn: ['COMPLETED', 'CANCELLED'] },
      },
      orderBy: { startTime: 'asc' },
    });

    if (!targets.length) {
      throw new BadRequestException('没有可停课的排课');
    }

    await this.prisma.$transaction(async (tx) => {
      for (const item of targets) {
        const impactedBookings = await this.scheduleNotificationService.findActiveBookings(
          tx,
          tenantId,
          item.id,
        );
        await this.cancelScheduleBookings(tx, item.id, dto.reason || '课程已取消');
        await tx.courseSchedule.update({
          where: { id: item.id },
          data: { status: 'CANCELLED' },
        });
        const changeLog = await this.createScheduleChangeLog(
          tx,
          item,
          {
            actionType: 'SUSPEND',
            scope: applyScope,
            reason: dto.reason,
            operator,
          },
          item,
        );
        await this.scheduleNotificationService.createForScheduleChange(tx, {
          tenantId,
          scheduleId: item.id,
          changeLogId: changeLog.id,
          actionType: 'SUSPEND',
          scope: applyScope,
          reason: dto.reason,
          beforeStartTime: item.startTime,
          afterStartTime: item.startTime,
          beforeEndTime: item.endTime,
          afterEndTime: item.endTime,
          beforeCoachId: item.coachId,
          afterCoachId: item.coachId,
          bookings: impactedBookings,
        });
        await this.scheduleSeriesRuleService.upsertExceptionForSchedule(tx, {
          tenantId,
          seriesId: item.seriesId!,
          scheduleId: item.id,
          targetDate: item.startTime,
          actionType: 'CANCEL',
          reason: dto.reason,
          operator,
        });
      }

      const ruleId = await this.scheduleSeriesRuleService.getRuleIdBySeriesId(
        tx,
        tenantId,
        schedule.seriesId,
      );
      if (applyScope === 'future') {
        await this.scheduleSeriesRuleService.markRuleEndedFromDate(
          tx,
          tenantId,
          ruleId,
          schedule.startTime,
        );
      }
      if (applyScope === 'series') {
        await this.scheduleSeriesRuleService.markRuleEnded(
          tx,
          tenantId,
          ruleId,
        );
      }
    });

    await this.publicCacheService.invalidateCoursePublic(tenantId);
    return {
      scope: applyScope,
      affected: targets.length,
      seriesId: schedule.seriesId ?? null,
    };
  }

  async cancelSchedule(
    tenantId: number,
    scheduleId: number,
    reason = '课程已取消',
    operator: ScheduleOperator = { role: 'OWNER', id: 0 },
  ) {
    const schedule = await this.prisma.courseSchedule.findFirst({
      where: { id: scheduleId, tenantId },
      include: { bookings: true },
    });

    if (!schedule) {
      throw new NotFoundException('排课不存在');
    }

    if (schedule.status !== 'SCHEDULED') {
      throw new BadRequestException('只能取消待开始的排课');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const impactedBookings = await this.scheduleNotificationService.findActiveBookings(
        tx,
        tenantId,
        scheduleId,
      );
      await this.cancelScheduleBookings(tx, scheduleId, reason);

      const updated = await tx.courseSchedule.update({
        where: { id: scheduleId },
        data: { status: 'CANCELLED' },
      });

      const changeLog = await this.createScheduleChangeLog(
        tx,
        schedule,
        {
          actionType: 'SUSPEND',
          scope: 'single',
          reason,
          operator,
        },
        updated,
      );
      await this.scheduleNotificationService.createForScheduleChange(tx, {
        tenantId,
        scheduleId,
        changeLogId: changeLog.id,
        actionType: 'SUSPEND',
        scope: 'single',
        reason,
        beforeStartTime: schedule.startTime,
        afterStartTime: updated.startTime,
        beforeEndTime: schedule.endTime,
        afterEndTime: updated.endTime,
        beforeCoachId: schedule.coachId,
        afterCoachId: updated.coachId,
        bookings: impactedBookings,
      });
      if (schedule.seriesId) {
        await this.scheduleSeriesRuleService.upsertExceptionForSchedule(tx, {
          tenantId,
          seriesId: schedule.seriesId,
          scheduleId,
          targetDate: schedule.startTime,
          actionType: 'CANCEL',
          reason,
          operator,
        });
      }

      return updated;
    });
    await this.publicCacheService.invalidateCoursePublic(tenantId);
    return updated;
  }

  private async updateSingleSchedule(
    tenantId: number,
    scheduleId: number,
    schedule: any,
    dto: UpdateScheduleDto,
    operator: ScheduleOperator,
  ) {
    const nextStartTime = dto.startTime ? new Date(dto.startTime) : schedule.startTime;
    const nextEndTime = dto.endTime ? new Date(dto.endTime) : schedule.endTime;
    const nextCoachId = dto.coachId || schedule.coachId;
    const nextResourceId =
      dto.resourceId !== undefined ? dto.resourceId ?? null : schedule.resourceId ?? null;

    if (dto.startTime || dto.endTime || dto.coachId || dto.resourceId !== undefined) {
      await this.schedulePolicyService.assertScheduleAllowed(
        tenantId,
        nextCoachId,
        nextStartTime,
        nextEndTime,
      );

      const conflict = await this.checkScheduleConflict(
        tenantId,
        nextCoachId,
        nextStartTime,
        nextEndTime,
        nextResourceId,
        scheduleId,
      );

      if (conflict) {
        throw new BadRequestException('该时间段的教练或场地资源已冲突');
      }
    }

    const updated = await this.prisma.courseSchedule.update({
      where: { id: scheduleId },
      data: {
        coachId: dto.coachId,
        resourceId: dto.resourceId !== undefined ? nextResourceId : undefined,
        startTime: dto.startTime ? nextStartTime : undefined,
        endTime: dto.endTime ? nextEndTime : undefined,
        location: dto.location,
        maxStudents: dto.maxStudents,
        status: dto.status as any,
      },
      include: {
        course: {
          select: { id: true, name: true, coverImage: true, type: true },
        },
        coach: {
          select: { id: true, name: true, avatar: true },
        },
        resource: {
          select: { id: true, name: true, type: true, capacity: true },
        },
      },
    });

    const actionType = this.resolveScheduleActionType(dto);
    const changeLog = await this.createScheduleChangeLog(
      this.prisma,
      schedule,
      {
        actionType,
        scope: 'single',
        reason: dto.reason,
        operator,
      },
      updated,
    );
    await this.scheduleNotificationService.createForScheduleChange(this.prisma, {
      tenantId,
      scheduleId,
      changeLogId: changeLog.id,
      actionType,
      scope: 'single',
      reason: dto.reason,
      beforeStartTime: schedule.startTime,
      afterStartTime: updated.startTime,
      beforeEndTime: schedule.endTime,
      afterEndTime: updated.endTime,
      beforeCoachId: schedule.coachId,
      afterCoachId: updated.coachId,
    });
    if (schedule.seriesId) {
      await this.scheduleSeriesRuleService.upsertExceptionForSchedule(this.prisma, {
        tenantId,
        seriesId: schedule.seriesId,
        scheduleId,
        targetDate: schedule.startTime,
        actionType:
          actionType === 'SUBSTITUTE'
            ? 'SUBSTITUTE'
            : dto.resourceId !== undefined &&
                (dto.startTime === undefined || dto.endTime === undefined)
              ? 'CHANGE_RESOURCE'
              : 'RESCHEDULE',
        newCoachId: updated.coachId,
        newResourceId: updated.resourceId ?? null,
        newStartTime: updated.startTime,
        newEndTime: updated.endTime,
        reason: dto.reason,
        operator,
      });
    }

    await this.publicCacheService.invalidateCoursePublic(tenantId);
    return {
      scope: 'single',
      affected: 1,
      seriesId: updated.seriesId ?? null,
      schedule: updated,
    };
  }

  private async updateFutureSchedules(
    tenantId: number,
    schedule: any,
    dto: UpdateScheduleDto,
    operator: ScheduleOperator,
  ) {
    const series = await this.prisma.scheduleSeries.findFirst({
      where: { id: schedule.seriesId!, tenantId },
    });

    if (!series) {
      throw new NotFoundException('排课系列不存在');
    }

    const targets = await this.prisma.courseSchedule.findMany({
      where: {
        tenantId,
        seriesId: schedule.seriesId!,
        startTime: { gte: schedule.startTime },
        status: { notIn: ['COMPLETED', 'CANCELLED'] },
      },
      orderBy: { startTime: 'asc' },
    });

    if (!targets.length) {
      throw new BadRequestException('没有可修改的后续排课');
    }

    const updates = await this.prepareScopedUpdates(tenantId, targets, dto);
    const actionType = this.resolveScheduleActionType(dto);
    const nextWeekdays = this.stringifyWeekdays(updates.map((item) => item.startTime));
    let nextSeriesId: number | null = null;

    await this.prisma.$transaction(async (tx) => {
      const nextRule = series.ruleId
        ? await this.scheduleSeriesRuleService.splitRuleSource(tx, {
            tenantId,
            ruleId: series.ruleId,
            splitStartDate: schedule.startTime,
            coachId: updates[0].coachId,
            resourceId: updates[0].resourceId,
            startDate: updates[0].startTime,
            endDate: updates[updates.length - 1].startTime,
            weekdays: nextWeekdays,
            startTime: this.getClockString(updates[0].startTime),
            endTime: this.getClockString(updates[0].endTime),
            location: updates[0].location,
            maxStudents: updates[0].maxStudents,
            operator,
          })
        : null;
      const nextSeries = await tx.scheduleSeries.create({
        data: {
          tenantId,
          courseId: schedule.courseId,
          coachId: updates[0].coachId,
          ruleId: nextRule?.id ?? null,
          resourceId: updates[0].resourceId,
          startDate: updates[0].startTime,
          endDate: updates[updates.length - 1].startTime,
          weekdays: nextWeekdays,
          startTime: this.getClockString(updates[0].startTime),
          endTime: this.getClockString(updates[0].endTime),
          location: updates[0].location,
          maxStudents: updates[0].maxStudents,
          status: 1,
        },
      });
      nextSeriesId = nextSeries.id;

      for (const item of updates) {
        const before = targets.find((target) => target.id === item.id);
        await tx.courseSchedule.update({
          where: { id: item.id },
          data: {
            coachId: item.coachId,
            resourceId: item.resourceId,
            startTime: item.startTime,
            endTime: item.endTime,
            location: item.location,
            maxStudents: item.maxStudents,
            status: item.status as any,
            seriesId: nextSeries.id,
          },
        });
        if (before) {
          const changeLog = await this.createScheduleChangeLog(
            tx,
            before,
            {
              actionType,
              scope: 'future',
              reason: dto.reason,
              operator,
            },
            {
              ...before,
              coachId: item.coachId,
              resourceId: item.resourceId,
              startTime: item.startTime,
              endTime: item.endTime,
              location: item.location,
            },
          );
          await this.scheduleNotificationService.createForScheduleChange(tx, {
            tenantId,
            scheduleId: before.id,
            changeLogId: changeLog.id,
            actionType,
            scope: 'future',
            reason: dto.reason,
            beforeStartTime: before.startTime,
            afterStartTime: item.startTime,
            beforeEndTime: before.endTime,
            afterEndTime: item.endTime,
            beforeCoachId: before.coachId,
            afterCoachId: item.coachId,
          });
        }
      }

      const remainingCount = await tx.courseSchedule.count({
        where: { tenantId, seriesId: schedule.seriesId! },
      });

      if (!remainingCount) {
        await tx.scheduleSeries.delete({
          where: { id: schedule.seriesId! },
        });
      } else {
        const previousEndDate = new Date(schedule.startTime);
        previousEndDate.setDate(previousEndDate.getDate() - 1);
        previousEndDate.setHours(0, 0, 0, 0);

        await tx.scheduleSeries.update({
          where: { id: schedule.seriesId! },
          data: { endDate: previousEndDate },
        });
      }
    });

    await this.publicCacheService.invalidateCoursePublic(tenantId);
    return {
      scope: 'future',
      affected: updates.length,
      seriesId: nextSeriesId,
    };
  }

  private async updateSeriesSchedules(
    tenantId: number,
    schedule: any,
    dto: UpdateScheduleDto,
    operator: ScheduleOperator,
  ) {
    const series = await this.prisma.scheduleSeries.findFirst({
      where: { id: schedule.seriesId!, tenantId },
      select: { id: true, ruleId: true },
    });

    const targets = await this.prisma.courseSchedule.findMany({
      where: {
        tenantId,
        seriesId: schedule.seriesId!,
        status: { notIn: ['COMPLETED', 'CANCELLED'] },
      },
      orderBy: { startTime: 'asc' },
    });

    if (!targets.length) {
      throw new BadRequestException('没有可修改的系列排课');
    }

    const updates = await this.prepareScopedUpdates(tenantId, targets, dto);
    const actionType = this.resolveScheduleActionType(dto);
    const nextWeekdays = this.stringifyWeekdays(updates.map((item) => item.startTime));

    await this.prisma.$transaction(async (tx) => {
      for (const item of updates) {
        const before = targets.find((target) => target.id === item.id);
        await tx.courseSchedule.update({
          where: { id: item.id },
          data: {
            coachId: item.coachId,
            resourceId: item.resourceId,
            startTime: item.startTime,
            endTime: item.endTime,
            location: item.location,
            maxStudents: item.maxStudents,
            status: item.status as any,
          },
        });
        if (before) {
          const changeLog = await this.createScheduleChangeLog(
            tx,
            before,
            {
              actionType,
              scope: 'series',
              reason: dto.reason,
              operator,
            },
            {
              ...before,
              coachId: item.coachId,
              resourceId: item.resourceId,
              startTime: item.startTime,
              endTime: item.endTime,
              location: item.location,
            },
          );
          await this.scheduleNotificationService.createForScheduleChange(tx, {
            tenantId,
            scheduleId: before.id,
            changeLogId: changeLog.id,
            actionType,
            scope: 'series',
            reason: dto.reason,
            beforeStartTime: before.startTime,
            afterStartTime: item.startTime,
            beforeEndTime: before.endTime,
            afterEndTime: item.endTime,
            beforeCoachId: before.coachId,
            afterCoachId: item.coachId,
          });
        }
      }

      const updatedSeries = await tx.scheduleSeries.update({
        where: { id: schedule.seriesId! },
        data: {
          coachId: updates[0].coachId,
          resourceId: updates[0].resourceId,
          startDate: updates[0].startTime,
          endDate: updates[updates.length - 1].startTime,
          weekdays: nextWeekdays,
          startTime: this.getClockString(updates[0].startTime),
          endTime: this.getClockString(updates[0].endTime),
          location: updates[0].location,
          maxStudents: updates[0].maxStudents,
        },
      });

      if (series?.ruleId) {
        await this.scheduleSeriesRuleService.syncRuleSource(tx, {
          tenantId,
          ruleId: series.ruleId,
          coachId: updates[0].coachId,
          resourceId: updates[0].resourceId,
          startDate: updatedSeries.startDate,
          endDate: updatedSeries.endDate,
          weekdays: nextWeekdays,
          startTime: this.getClockString(updates[0].startTime),
          endTime: this.getClockString(updates[0].endTime),
          location: updates[0].location,
          maxStudents: updates[0].maxStudents,
        });
      }
    });

    await this.publicCacheService.invalidateCoursePublic(tenantId);
    return {
      scope: 'series',
      affected: updates.length,
      seriesId: schedule.seriesId!,
    };
  }

  private async prepareBatchScheduleCandidates(
    tenantId: number,
    coachId: number,
    dates: string[],
    startClock: string,
    endClock: string,
    resourceId?: number,
  ) {
    const successful: Array<{ date: string; startTime: Date; endTime: Date }> = [];
    const conflicts: string[] = [];

    for (const dateStr of [...dates].sort()) {
      const startTime = this.mergeDateAndClock(dateStr, startClock);
      const endTime = this.mergeDateAndClock(dateStr, endClock);

      await this.schedulePolicyService.assertScheduleAllowed(
        tenantId,
        coachId,
        startTime,
        endTime,
      );

      const conflict = await this.checkScheduleConflict(
        tenantId,
        coachId,
        startTime,
        endTime,
        resourceId,
      );

      if (conflict) {
        conflicts.push(dateStr);
        continue;
      }

      successful.push({ date: dateStr, startTime, endTime });
    }

    return { successful, conflicts };
  }

  private async prepareScopedUpdates(
    tenantId: number,
    targets: any[],
    dto: UpdateScheduleDto,
  ) {
    const updates: ScopedScheduleUpdate[] = [];

    for (const item of targets) {
      const startClock = dto.startTime
        ? this.getClockString(new Date(dto.startTime))
        : this.getClockString(item.startTime);
      const endClock = dto.endTime
        ? this.getClockString(new Date(dto.endTime))
        : this.getClockString(item.endTime);

      const nextStartTime = this.mergeDateAndClock(item.startTime, startClock);
      const nextEndTime = this.mergeDateAndClock(item.startTime, endClock);
      const nextCoachId = dto.coachId || item.coachId;
      const nextResourceId =
        dto.resourceId !== undefined ? dto.resourceId ?? null : item.resourceId ?? null;

      await this.schedulePolicyService.assertScheduleAllowed(
        tenantId,
        nextCoachId,
        nextStartTime,
        nextEndTime,
      );

      const conflict = await this.checkScheduleConflict(
        tenantId,
        nextCoachId,
        nextStartTime,
        nextEndTime,
        nextResourceId,
        item.id,
      );

      if (conflict) {
        throw new BadRequestException(
          `${this.toDateLabel(item.startTime)} 时间冲突，无法批量修改`,
        );
      }

      updates.push({
        id: item.id,
        coachId: nextCoachId,
        resourceId: nextResourceId,
        startTime: nextStartTime,
        endTime: nextEndTime,
        location: dto.location ?? item.location ?? null,
        maxStudents: dto.maxStudents ?? item.maxStudents,
        status: dto.status || item.status,
      });
    }

    return updates;
  }

  private async getScopedSchedules(
    tenantId: number,
    schedule: any,
    scope: 'single' | 'future' | 'series',
  ) {
    if (scope === 'single' || !schedule.seriesId) {
      return [schedule];
    }

    const where: Prisma.CourseScheduleWhereInput = {
      tenantId,
      seriesId: schedule.seriesId,
      status: { notIn: ['COMPLETED', 'CANCELLED'] },
      ...(scope === 'future' ? { startTime: { gte: schedule.startTime } } : {}),
    };

    return this.prisma.courseSchedule.findMany({
      where,
      orderBy: { startTime: 'asc' },
    });
  }

  private async collectPreviewValidationErrors(
    tenantId: number,
    targets: any[],
    dto: PreviewScheduleChangeDto,
  ) {
    const errors: string[] = [];

    for (const item of targets) {
      const startClock = dto.startTime
        ? this.getClockString(new Date(dto.startTime))
        : this.getClockString(item.startTime);
      const endClock = dto.endTime
        ? this.getClockString(new Date(dto.endTime))
        : this.getClockString(item.endTime);

      const nextStartTime = this.mergeDateAndClock(item.startTime, startClock);
      const nextEndTime = this.mergeDateAndClock(item.startTime, endClock);
      const nextCoachId = dto.coachId || item.coachId;
      const nextResourceId =
        dto.resourceId !== undefined ? dto.resourceId ?? null : item.resourceId ?? null;

      try {
        await this.schedulePolicyService.assertScheduleAllowed(
          tenantId,
          nextCoachId,
          nextStartTime,
          nextEndTime,
        );

        const conflict = await this.checkScheduleConflict(
          tenantId,
          nextCoachId,
          nextStartTime,
          nextEndTime,
          nextResourceId,
          item.id,
        );

        if (conflict) {
          errors.push(`${this.toDateLabel(item.startTime)} 存在教练或场地资源冲突`);
        }
      } catch (error: any) {
        errors.push(`${this.toDateLabel(item.startTime)} ${error?.message || '校验失败'}`);
      }

      if (errors.length >= 5) {
        break;
      }
    }

    return errors;
  }

  private async cancelScheduleBookings(
    tx: Prisma.TransactionClient | PrismaService,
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

  private resolveTimelineRange(query: QueryScheduleTimelineDto) {
    if (query.startDate || query.endDate) {
      return this.resolveDateRange(query.startDate, query.endDate, query.view === 'day' ? 0 : 6);
    }

    const anchor = query.date ? new Date(query.date) : new Date();
    anchor.setHours(0, 0, 0, 0);
    if (query.view === 'day') {
      return {
        startDate: anchor,
        endDate: this.endOfDay(anchor),
      };
    }

    const weekDay = anchor.getDay();
    const startDate = this.addDays(anchor, -weekDay);
    return {
      startDate,
      endDate: this.endOfDay(this.addDays(startDate, 6)),
    };
  }

  private resolveDateRange(startDate?: string, endDate?: string, fallbackDays = 6) {
    const start = startDate ? new Date(startDate) : new Date();
    start.setHours(0, 0, 0, 0);

    const end = endDate ? new Date(endDate) : this.addDays(start, fallbackDays);
    end.setHours(23, 59, 59, 999);

    return {
      startDate: start,
      endDate: end,
    };
  }

  private endOfDay(value: Date) {
    const next = new Date(value);
    next.setHours(23, 59, 59, 999);
    return next;
  }

  private addDays(value: Date, amount: number) {
    const next = new Date(value);
    next.setDate(next.getDate() + amount);
    return next;
  }

  private async findOperationalSchedules(
    tenantId: number,
    filters: {
      startDate: Date;
      endDate: Date;
      coachId?: number;
      courseId?: number;
      resourceId?: number;
      status?: string;
    },
  ) {
    return this.prisma.courseSchedule.findMany({
      where: {
        tenantId,
        startTime: {
          gte: filters.startDate,
          lte: filters.endDate,
        },
        ...(filters.courseId ? { courseId: filters.courseId } : {}),
        ...(filters.coachId ? { coachId: filters.coachId } : {}),
        ...(filters.resourceId ? { resourceId: filters.resourceId } : {}),
        ...(filters.status ? { status: filters.status as any } : {}),
      },
      include: {
        course: {
          select: { id: true, name: true, coverImage: true, type: true, duration: true },
        },
        coach: {
          select: { id: true, name: true, avatar: true },
        },
        resource: {
          select: { id: true, name: true, type: true, capacity: true },
        },
      },
      orderBy: { startTime: 'asc' },
    });
  }

  private enrichScheduleOperationalFlags(
    schedule: any,
    waitlistCounts: Map<number, number>,
    conflictScheduleIds: Set<number>,
  ) {
    const waitlistCount = waitlistCounts.get(schedule.id) || 0;
    const maxStudents = schedule.maxStudents || 0;
    const bookedCount = schedule.bookedCount || 0;

    return {
      ...schedule,
      waitlistCount,
      bookedRate: maxStudents > 0 ? Number(((bookedCount / maxStudents) * 100).toFixed(1)) : 0,
      isFull: maxStudents > 0 && bookedCount >= maxStudents,
      hasWaitlist: waitlistCount > 0,
      hasConflict: conflictScheduleIds.has(schedule.id),
    };
  }

  private getScheduleHotScore(schedule: {
    bookedRate: number;
    waitlistCount: number;
    hasConflict: boolean;
    isFull: boolean;
  }) {
    return (
      schedule.bookedRate +
      schedule.waitlistCount * 20 +
      (schedule.hasConflict ? 40 : 0) +
      (schedule.isFull ? 15 : 0)
    );
  }

  private detectScheduleConflicts(schedules: any[]) {
    const sorted = [...schedules].sort(
      (left, right) => left.startTime.getTime() - right.startTime.getTime(),
    );
    const conflicts: ScheduleConflictRecord[] = [];
    const conflictScheduleIds = new Set<number>();

    for (let index = 0; index < sorted.length; index += 1) {
      const current = sorted[index];

      for (let nextIndex = index + 1; nextIndex < sorted.length; nextIndex += 1) {
        const target = sorted[nextIndex];
        if (target.startTime >= current.endTime) {
          break;
        }

        if (!this.hasScheduleOverlap(current, target)) {
          continue;
        }

        if (current.coachId === target.coachId) {
          conflicts.push({
            type: 'COACH',
            date: this.toDateLabel(current.startTime),
            overlapStart: new Date(Math.max(current.startTime.getTime(), target.startTime.getTime())),
            overlapEnd: new Date(Math.min(current.endTime.getTime(), target.endTime.getTime())),
            coachId: current.coachId,
            coachName: current.coach?.name || target.coach?.name || `Coach #${current.coachId}`,
            schedules: [current, target],
          });
          conflictScheduleIds.add(current.id);
          conflictScheduleIds.add(target.id);
        }

        if (current.resourceId && current.resourceId === target.resourceId) {
          conflicts.push({
            type: 'RESOURCE',
            date: this.toDateLabel(current.startTime),
            overlapStart: new Date(Math.max(current.startTime.getTime(), target.startTime.getTime())),
            overlapEnd: new Date(Math.min(current.endTime.getTime(), target.endTime.getTime())),
            resourceId: current.resourceId,
            resourceName: current.resource?.name || target.resource?.name || `Resource #${current.resourceId}`,
            schedules: [current, target],
          });
          conflictScheduleIds.add(current.id);
          conflictScheduleIds.add(target.id);
        }
      }
    }

    return { conflicts, conflictScheduleIds };
  }

  private hasScheduleOverlap(left: { startTime: Date; endTime: Date }, right: { startTime: Date; endTime: Date }) {
    return left.startTime < right.endTime && right.startTime < left.endTime;
  }

  private mapConflictRecord(item: ScheduleConflictRecord) {
    return {
      type: item.type,
      date: item.date,
      overlapStart: item.overlapStart,
      overlapEnd: item.overlapEnd,
      coachId: item.coachId,
      coachName: item.coachName,
      resourceId: item.resourceId,
      resourceName: item.resourceName,
      schedules: item.schedules.map((schedule) => ({
        id: schedule.id,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        status: schedule.status,
        location: schedule.location,
        bookedCount: schedule.bookedCount,
        maxStudents: schedule.maxStudents,
        course: schedule.course
          ? {
              id: schedule.course.id,
              name: schedule.course.name,
              type: schedule.course.type,
              coverImage: schedule.course.coverImage,
            }
          : null,
        coach: schedule.coach
          ? {
              id: schedule.coach.id,
              name: schedule.coach.name,
              avatar: schedule.coach.avatar,
            }
          : null,
        resource: schedule.resource
          ? {
              id: schedule.resource.id,
              name: schedule.resource.name,
              type: schedule.resource.type,
            }
          : null,
      })),
    };
  }

  private buildDateKeys(startDate: Date, endDate: Date) {
    const dates: string[] = [];
    const cursor = new Date(startDate);

    while (cursor <= endDate) {
      dates.push(this.toDateLabel(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }

    return dates;
  }

  private resolveScheduleActionType(dto: UpdateScheduleDto): ScheduleActionType {
    if (dto.actionType === 'SUBSTITUTE') {
      return 'SUBSTITUTE';
    }

    if (dto.actionType === 'RESCHEDULE') {
      return 'RESCHEDULE';
    }

    return dto.coachId && !dto.startTime && !dto.endTime ? 'SUBSTITUTE' : 'RESCHEDULE';
  }

  private async createScheduleChangeLog(
    tx: Prisma.TransactionClient | PrismaService,
    before: any,
    meta: {
      actionType: ScheduleActionType;
      scope: string;
      reason?: string;
      operator: ScheduleOperator;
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

  private async ensureCourseExists(tenantId: number, courseId: number) {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, tenantId, status: 1 },
    });

    if (!course) {
      throw new NotFoundException('课程不存在');
    }

    return course;
  }

  private async ensureCoachExists(tenantId: number, coachId: number) {
    const coach = await this.prisma.coach.findFirst({
      where: { id: coachId, tenantId, status: 1 },
    });

    if (!coach) {
      throw new NotFoundException('教练不存在');
    }

    return coach;
  }

  private async ensureResourceExists(tenantId: number, resourceId: number) {
    const resource = await this.prisma.scheduleResource.findFirst({
      where: { id: resourceId, tenantId, status: 1 },
    });

    if (!resource) {
      throw new NotFoundException('排课资源不存在');
    }

    return resource;
  }

  private async ensureAllowedCoachIds(tenantId: number, coachIds?: number[]) {
    if (!coachIds?.length) {
      return;
    }

    const uniqueCoachIds = Array.from(new Set(coachIds.map((item) => Number(item)).filter(Boolean)));
    const count = await this.prisma.coach.count({
      where: {
        tenantId,
        status: 1,
        id: { in: uniqueCoachIds },
      },
    });

    if (count !== uniqueCoachIds.length) {
      throw new BadRequestException('可授课教练中包含无效教练');
    }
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

  private stringifyAllowedCoachIds(coachIds?: number[], defaultCoachId?: number | null) {
    const normalized = Array.from(
      new Set(
        [...(coachIds || []), ...(defaultCoachId ? [defaultCoachId] : [])]
          .map((item) => Number(item))
          .filter((item) => Number.isInteger(item) && item > 0),
      ),
    );

    return normalized.length ? JSON.stringify(normalized) : null;
  }

  private assertCoachCanTeachCourse(course: any, coachId: number) {
    const allowedCoachIds = this.parseAllowedCoachIds(course.allowedCoachIds);
    if (!allowedCoachIds.length) {
      return;
    }

    if (!allowedCoachIds.includes(coachId)) {
      throw new BadRequestException('该教练未绑定当前课程，不允许排课');
    }
  }

  private mergeDateAndClock(baseDate: string | Date, clock: string) {
    const date = baseDate instanceof Date ? new Date(baseDate) : new Date(baseDate);
    const [hour, minute] = clock.split(':').map(Number);
    date.setHours(hour || 0, minute || 0, 0, 0);
    return date;
  }

  private getClockString(value: Date) {
    return `${String(value.getHours()).padStart(2, '0')}:${String(
      value.getMinutes(),
    ).padStart(2, '0')}`;
  }

  private stringifyWeekdays(dates: Date[]) {
    return Array.from(new Set(dates.map((item) => item.getDay())))
      .sort((left, right) => left - right)
      .join(',');
  }

  private toDateLabel(value: Date) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private async getWaitlistCountsByScheduleIds(scheduleIds: number[]) {
    const ids = Array.from(new Set(scheduleIds.filter(Boolean)));
    const counts = new Map<number, number>();

    if (!ids.length) {
      return counts;
    }

    const rows = await this.prisma.booking.groupBy({
      by: ['scheduleId'],
      where: {
        scheduleId: { in: ids },
        status: 'WAITLIST',
      },
      _count: {
        scheduleId: true,
      },
    });

    rows.forEach((item) => {
      counts.set(item.scheduleId, item._count.scheduleId);
    });

    return counts;
  }

  private async checkScheduleConflict(
    tenantId: number,
    coachId: number,
    startTime: Date,
    endTime: Date,
    resourceId?: number | null,
    excludeScheduleId?: number,
  ): Promise<boolean> {
    const overlap: Prisma.CourseScheduleWhereInput = {
      OR: [
        {
          startTime: { lte: startTime },
          endTime: { gt: startTime },
        },
        {
          startTime: { lt: endTime },
          endTime: { gte: endTime },
        },
        {
          startTime: { gte: startTime },
          endTime: { lte: endTime },
        },
      ],
    };

    const where: Prisma.CourseScheduleWhereInput = {
      tenantId,
      status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
      AND: [
        overlap,
        {
          OR: [
            { coachId },
            ...(resourceId ? [{ resourceId }] : []),
          ],
        },
      ],
    };

    if (excludeScheduleId) {
      where.id = { not: excludeScheduleId };
    }

    const count = await this.prisma.courseSchedule.count({ where });
    return count > 0;
  }
}
