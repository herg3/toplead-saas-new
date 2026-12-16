import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { ScheduleNotificationService } from '../schedule-notification/schedule-notification.service';
import { TrainingRecordService } from '../training-record/training-record.service';
import { CouponService } from '../coupon/coupon.service';
import {
  CancelBookingDto,
  CreateBookingDto,
  QueryBookingDto,
  VerifyBookingDto,
} from './dto';

type BookingRules = {
  advanceBookingHours?: number;
  latestBookingHours?: number;
  dailyBookingLimit?: number;
  weeklyBookingLimit?: number;
  allowCancel?: boolean;
  cancelDeadlineHours?: number;
  dailyCancelLimit?: number;
  enablePenalty?: boolean;
  penaltyAmount?: number;
  monthlyNoShowLimit?: number;
  checkInAdvanceMinutes?: number;
  lateCheckInGraceMinutes?: number;
};

@Injectable()
export class BookingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
    private readonly scheduleNotificationService: ScheduleNotificationService,
    private readonly trainingRecordService: TrainingRecordService,
    private readonly couponService: CouponService,
  ) {}

  async findAll(tenantId: number, query: QueryBookingDto) {
    const {
      userId,
      scheduleId,
      status,
      startDate,
      endDate,
      keyword,
      page = 1,
      pageSize = 20,
    } = query;
    const skip = (page - 1) * pageSize;

    const where: Prisma.BookingWhereInput = { tenantId };

    if (userId) {
      where.userId = userId;
    }
    if (scheduleId) {
      where.scheduleId = scheduleId;
    }
    if (status) {
      where.status = status as any;
    }
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        where.createdAt.gte = new Date(startDate);
      }
      if (endDate) {
        where.createdAt.lte = new Date(endDate);
      }
    }
    if (keyword) {
      where.OR = [
        { bookingNo: { contains: keyword } },
        { user: { phone: { contains: keyword } } },
      ];
    }

    const [list, total] = await Promise.all([
      this.prisma.booking.findMany({
        where,
        include: {
          user: {
            select: { id: true, phone: true, nickname: true, avatar: true },
          },
          schedule: {
            include: {
              course: {
                select: { id: true, name: true, coverImage: true, type: true },
              },
              coach: {
                select: { id: true, name: true, avatar: true },
              },
            },
          },
          memberCard: {
            select: { id: true, cardNo: true },
          },
          courseEntitlement: {
            select: { id: true, courseId: true, remainingUses: true, status: true },
          },
        },
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.booking.count({ where }),
    ]);

    return {
      list,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async findOne(
    tenantId: number,
    bookingId: number,
    requesterId?: number,
    requesterRole?: string,
  ) {
    const booking = await this.prisma.booking.findFirst({
      where: { id: bookingId, tenantId },
      include: {
        user: {
          select: { id: true, phone: true, nickname: true, avatar: true },
        },
        schedule: {
          include: {
            course: true,
            coach: {
              select: { id: true, name: true, avatar: true, phone: true },
            },
          },
        },
        memberCard: {
          include: { template: true },
        },
        courseEntitlement: true,
      },
    });

    if (!booking) {
      throw new NotFoundException('预约不存在');
    }

    const isAdmin = ['OWNER', 'COACH'].includes(String(requesterRole || ''));
    if (requesterId && !isAdmin && booking.userId !== requesterId) {
      throw new ForbiddenException('无权查看该预约');
    }

    return booking;
  }

  async create(tenantId: number, userId: number, dto: CreateBookingDto) {
    const schedule = await this.prisma.courseSchedule.findFirst({
      where: { id: dto.scheduleId, tenantId, status: 'SCHEDULED' },
      include: { course: true },
    });

    if (!schedule) {
      throw new NotFoundException('课程排期不存在或已取消');
    }

    await this.validateCreateRules(tenantId, userId, schedule.startTime);

    const existingBooking = await this.prisma.booking.findFirst({
      where: {
        userId,
        scheduleId: dto.scheduleId,
        status: { notIn: ['CANCELLED'] },
      },
    });

    if (existingBooking) {
      throw new BadRequestException('您已预约该课程');
    }

    if (dto.memberCardId && dto.courseEntitlementId) {
      throw new BadRequestException('会员卡和课程权益不能同时使用');
    }

    let memberCard = null;
    if (dto.memberCardId) {
      memberCard = await this.prisma.memberCard.findFirst({
        where: { id: dto.memberCardId, userId, tenantId, status: 1 },
        include: { template: true },
      });

      if (!memberCard) {
        throw new BadRequestException('会员卡不存在或已失效');
      }

      if (
        memberCard.template.type === 'TIMES' &&
        memberCard.remainingTimes !== null &&
        memberCard.remainingTimes <= 0
      ) {
        throw new BadRequestException('会员卡次数已用完');
      }

      if (memberCard.expiredAt && memberCard.expiredAt < new Date()) {
        throw new BadRequestException('会员卡已过期');
      }
    }

    let courseEntitlement = null;
    if (dto.courseEntitlementId) {
      courseEntitlement = await this.validateCourseEntitlementForBooking(
        this.prisma,
        tenantId,
        userId,
        schedule.courseId,
        dto.courseEntitlementId,
      );
    }

    const bookingNo = this.generateBookingNo(tenantId);
    const verifyCode = this.generateVerifyCode();

    const booking = await this.prisma.$transaction(async (tx) => {
      const capacityResult = await tx.courseSchedule.updateMany({
        where: {
          id: dto.scheduleId,
          tenantId,
          status: 'SCHEDULED',
          bookedCount: { lt: schedule.maxStudents },
        },
        data: { bookedCount: { increment: 1 } },
      });

      if (capacityResult.count === 0) {
        const waitlistOrder = await this.getNextWaitlistOrder(tx, dto.scheduleId);

        return tx.booking.create({
          data: {
            tenantId,
            userId,
            scheduleId: dto.scheduleId,
            memberCardId: dto.memberCardId,
            courseEntitlementId: dto.courseEntitlementId,
            bookingNo,
            status: 'WAITLIST',
            waitlistOrder,
            remark: dto.remark,
          },
        });
      }

      const newBooking = await tx.booking.create({
        data: {
          tenantId,
          userId,
          scheduleId: dto.scheduleId,
          memberCardId: dto.memberCardId,
          courseEntitlementId: dto.courseEntitlementId,
          bookingNo,
          verifyCode,
          status: 'CONFIRMED',
          remark: dto.remark,
        },
      });

      if (memberCard && memberCard.template.type === 'TIMES') {
        await tx.memberCard.update({
          where: { id: memberCard.id },
          data: { remainingTimes: { decrement: 1 } },
        });
      }

      if (courseEntitlement) {
        await this.consumeCourseEntitlement(tx, courseEntitlement.id);
      }

      return newBooking;
    });

    return this.findOne(tenantId, booking.id);
  }

  async cancel(
    tenantId: number,
    bookingId: number,
    userId: number,
    dto: CancelBookingDto,
    isAdmin = false,
  ) {
    const booking = await this.prisma.booking.findFirst({
      where: { id: bookingId, tenantId },
      include: {
        schedule: true,
        memberCard: { include: { template: true } },
        courseEntitlement: true,
      },
    });

    if (!booking) {
      throw new NotFoundException('预约不存在');
    }

    if (!isAdmin && booking.userId !== userId) {
      throw new ForbiddenException('无权操作');
    }

    if (!['PENDING', 'CONFIRMED', 'WAITLIST'].includes(booking.status)) {
      throw new BadRequestException('该预约状态不允许取消');
    }

    if (!isAdmin && booking.status !== 'WAITLIST') {
      await this.validateCancelRules(
        tenantId,
        userId,
        booking.schedule.startTime,
      );
    }

    await this.executeCancelTransaction(bookingId, booking, dto.reason);

    return { success: true, message: '预约已取消' };
  }

  async verify(tenantId: number, dto: VerifyBookingDto, verifierId: number) {
    const booking = await this.prisma.booking.findFirst({
      where: { tenantId, verifyCode: dto.verifyCode, status: 'CONFIRMED' },
      include: {
        schedule: true,
        user: { select: { id: true, nickname: true, phone: true } },
      },
    });

    if (!booking) {
      throw new NotFoundException('核销码无效或预约已处理');
    }

    const rules = await this.getBookingRules(tenantId);
    const now = new Date();
    const { checkInOpenTime, lateCheckInDeadline } = this.getVerifyWindow(
      booking.schedule.startTime,
      rules,
    );

    if (now < checkInOpenTime) {
      throw new BadRequestException('当前未到可签到时间');
    }

    if (now > lateCheckInDeadline) {
      throw new BadRequestException('已超过迟到签到时限');
    }

    const startTime = checkInOpenTime;
    const endTime = lateCheckInDeadline;

    if (now < startTime || now > endTime) {
      throw new BadRequestException('不在核销时间范围内');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: 'CHECKED_IN',
          verifiedAt: new Date(),
          verifiedBy: verifierId,
        },
      });
      await this.trainingRecordService.upsertFromBooking(tenantId, booking.id, tx);
    });
    await this.couponService.safeAwardPointsByEvent(tenantId, booking.userId, 'BOOKING_VERIFIED', {
      relatedId: booking.id,
    });

    return {
      success: true,
      message: '核销成功',
      booking: {
        id: booking.id,
        bookingNo: booking.bookingNo,
        user: booking.user,
        courseName: booking.schedule.startTime,
      },
    };
  }

  async markNoShow(tenantId: number, bookingId: number) {
    const booking = await this.prisma.booking.findFirst({
      where: { id: bookingId, tenantId, status: { in: ['CONFIRMED', 'CHECKED_IN'] } },
      include: {
        memberCard: {
          include: {
            template: true,
          },
        },
      },
    });

    if (!booking) {
      throw new NotFoundException('预约不存在');
    }

    const rules = await this.getBookingRules(tenantId);
    const penaltyTimes = rules.enablePenalty
      ? Math.max(0, Math.trunc(Number(rules.penaltyAmount || 0)))
      : 0;

    return this.prisma.$transaction(async (tx) => {
      const updatedBooking = await tx.booking.update({
        where: { id: bookingId },
        data: { status: 'NO_SHOW' },
      });

      if (
        penaltyTimes > 0 &&
        booking.memberCard &&
        booking.memberCard.template?.type === 'TIMES' &&
        booking.memberCard.remainingTimes !== null
      ) {
        const nextRemainingTimes = Math.max(
          0,
          Number(booking.memberCard.remainingTimes) - penaltyTimes,
        );

        await tx.memberCard.update({
          where: { id: booking.memberCard.id },
          data: {
            remainingTimes: nextRemainingTimes,
            status: nextRemainingTimes > 0 ? booking.memberCard.status : 0,
          },
        });
      }

      return {
        ...updatedBooking,
        penaltyApplied: penaltyTimes,
      };
    });
  }

  async markComplete(tenantId: number, bookingId: number) {
    const booking = await this.prisma.booking.findFirst({
      where: { id: bookingId, tenantId, status: 'CHECKED_IN' },
    });

    if (!booking) {
      throw new NotFoundException('预约不存在或状态不正确');
    }

    const updatedBooking = await this.prisma.$transaction(async (tx) => {
      const updatedBooking = await tx.booking.update({
        where: { id: bookingId },
        data: { status: 'COMPLETED' },
      });
      await this.trainingRecordService.upsertFromBooking(tenantId, bookingId, tx);
      return updatedBooking;
    });
    await this.couponService.safeAwardPointsByEvent(tenantId, booking.userId, 'CLASS_COMPLETED', {
      relatedId: bookingId,
    });
    return updatedBooking;
  }

  async getUserBookings(tenantId: number, userId: number, status?: string) {
    const where: Prisma.BookingWhereInput = { tenantId, userId };
    if (status) {
      where.status = status as any;
    }

    return this.prisma.booking.findMany({
      where,
      include: {
        schedule: {
          include: {
            course: {
              select: {
                id: true,
                name: true,
                coverImage: true,
                type: true,
                duration: true,
              },
            },
            coach: {
              select: { id: true, name: true, avatar: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getTodayStats(tenantId: number) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const stats = await this.prisma.booking.groupBy({
      by: ['status'],
      where: {
        tenantId,
        schedule: {
          startTime: { gte: today, lt: tomorrow },
        },
      },
      _count: true,
    });

    return stats.reduce(
      (acc, item) => {
        acc[item.status] = item._count;
        acc.total += item._count;
        return acc;
      },
      { total: 0 } as Record<string, number>,
    );
  }

  private async executeCancelTransaction(
    bookingId: number,
    booking: {
      tenantId?: number;
      userId?: number;
      scheduleId: number;
      status?: string;
      memberCardId: number | null;
      courseEntitlementId?: number | null;
      memberCard?: {
        template?: {
          type?: string;
        };
      } | null;
    },
    reason?: string,
  ) {
    await this.prisma.$transaction(async (tx) => {
      await tx.booking.update({
        where: { id: bookingId },
        data: {
          status: 'CANCELLED',
          waitlistOrder: null,
          cancelReason: reason,
          cancelledAt: new Date(),
        },
      });

      if (booking.status === 'WAITLIST') {
        await this.normalizeWaitlistOrders(tx, booking.scheduleId);
        return;
      }

      await tx.courseSchedule.update({
        where: { id: booking.scheduleId },
        data: { bookedCount: { decrement: 1 } },
      });

      if (booking.memberCard && booking.memberCard.template?.type === 'TIMES') {
        await tx.memberCard.update({
          where: { id: booking.memberCardId! },
          data: { remainingTimes: { increment: 1 } },
        });
      }

      if (booking.courseEntitlementId) {
        await tx.courseEntitlement.update({
          where: { id: booking.courseEntitlementId },
          data: {
            remainingUses: { increment: 1 },
            status: 'ACTIVE',
          },
        });
      }

      await this.promoteWaitlist(tx, booking.scheduleId);
    });
  }

  private async validateCreateRules(
    tenantId: number,
    userId: number,
    scheduleStartTime: Date,
  ) {
    const rules = await this.getBookingRules(tenantId);
    const now = new Date();
    const startTime = new Date(scheduleStartTime);

    if (rules.advanceBookingHours && rules.advanceBookingHours > 0) {
      const bookingOpenTime = new Date(startTime);
      bookingOpenTime.setHours(
        bookingOpenTime.getHours() - rules.advanceBookingHours,
      );

      if (now < bookingOpenTime) {
        throw new BadRequestException(
          `未到可预约时间，请在开课前${rules.advanceBookingHours}小时内预约`,
        );
      }
    }

    if (rules.latestBookingHours && rules.latestBookingHours > 0) {
      const bookingDeadline = new Date(startTime);
      bookingDeadline.setHours(
        bookingDeadline.getHours() - rules.latestBookingHours,
      );

      if (now > bookingDeadline) {
        throw new BadRequestException(
          `当前课程已过预约截止时间，请至少提前${rules.latestBookingHours}小时预约`,
        );
      }
    }

    if (rules.dailyBookingLimit && rules.dailyBookingLimit > 0) {
      const { start, end } = this.getDayBoundary(startTime);
      const count = await this.prisma.booking.count({
        where: {
          tenantId,
          userId,
          status: { notIn: ['CANCELLED', 'WAITLIST'] },
          schedule: {
            startTime: { gte: start, lte: end },
          },
        },
      });

      if (count >= rules.dailyBookingLimit) {
        throw new BadRequestException(
          `已达到单日预约上限（${rules.dailyBookingLimit}节）`,
        );
      }
    }

    if (rules.weeklyBookingLimit && rules.weeklyBookingLimit > 0) {
      const { start, end } = this.getWeekBoundary(startTime);
      const count = await this.prisma.booking.count({
        where: {
          tenantId,
          userId,
          status: { notIn: ['CANCELLED', 'WAITLIST'] },
          schedule: {
            startTime: { gte: start, lte: end },
          },
        },
      });

      if (count >= rules.weeklyBookingLimit) {
        throw new BadRequestException(
          `已达到单周预约上限（${rules.weeklyBookingLimit}节）`,
        );
      }
    }

    if (rules.enablePenalty && rules.monthlyNoShowLimit && rules.monthlyNoShowLimit > 0) {
      const { start, end } = this.getMonthBoundary(now);
      const noShowCount = await this.prisma.booking.count({
        where: {
          tenantId,
          userId,
          status: 'NO_SHOW',
          updatedAt: { gte: start, lte: end },
        },
      });

      if (noShowCount >= rules.monthlyNoShowLimit) {
        throw new BadRequestException(
          `本月爽约已达上限（${rules.monthlyNoShowLimit}次），当前不可继续预约`,
        );
      }
    }
  }

  private async validateCancelRules(
    tenantId: number,
    userId: number,
    scheduleStartTime: Date,
  ) {
    const rules = await this.getBookingRules(tenantId);
    const now = new Date();

    if (rules.allowCancel === false) {
      throw new BadRequestException('当前门店暂不允许用户自行取消预约');
    }

    if (rules.cancelDeadlineHours && rules.cancelDeadlineHours > 0) {
      const deadlineTime = new Date(scheduleStartTime);
      deadlineTime.setHours(
        deadlineTime.getHours() - rules.cancelDeadlineHours,
      );

      if (now > deadlineTime) {
        throw new BadRequestException(
          `开课前${rules.cancelDeadlineHours}小时内不可取消预约`,
        );
      }
    }

    if (rules.dailyCancelLimit && rules.dailyCancelLimit > 0) {
      const { start, end } = this.getDayBoundary(now);
      const cancelCount = await this.prisma.booking.count({
        where: {
          tenantId,
          userId,
          status: 'CANCELLED',
          cancelledAt: { gte: start, lte: end },
        },
      });

      if (cancelCount >= rules.dailyCancelLimit) {
        throw new BadRequestException(
          `已达到单日取消上限（${rules.dailyCancelLimit}次）`,
        );
      }
    }
  }

  private async getBookingRules(tenantId: number): Promise<BookingRules> {
    return (await this.settingsService.getBookingRules(tenantId)) as BookingRules;
  }

  private getVerifyWindow(scheduleStartTime: Date, rules: BookingRules) {
    const startTime = new Date(scheduleStartTime);
    const checkInAdvanceMinutes = this.normalizeNonNegativeInteger(
      rules.checkInAdvanceMinutes,
      30,
    );
    const lateCheckInGraceMinutes = this.normalizeNonNegativeInteger(
      rules.lateCheckInGraceMinutes,
      30,
    );

    const checkInOpenTime = new Date(startTime);
    checkInOpenTime.setMinutes(
      checkInOpenTime.getMinutes() - checkInAdvanceMinutes,
    );

    const lateCheckInDeadline = new Date(startTime);
    lateCheckInDeadline.setMinutes(
      lateCheckInDeadline.getMinutes() + lateCheckInGraceMinutes,
    );

    return {
      checkInOpenTime,
      lateCheckInDeadline,
    };
  }

  private normalizeNonNegativeInteger(value: number | undefined, fallback: number) {
    const next = Number(value);
    if (!Number.isFinite(next)) {
      return fallback;
    }

    return Math.max(0, Math.trunc(next));
  }

  private getMonthBoundary(baseDate: Date) {
    const start = new Date(baseDate.getFullYear(), baseDate.getMonth(), 1);
    start.setHours(0, 0, 0, 0);

    const end = new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, 0);
    end.setHours(23, 59, 59, 999);

    return { start, end };
  }

  private getDayBoundary(date: Date) {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }

  private getWeekBoundary(date: Date) {
    const current = new Date(date);
    current.setHours(0, 0, 0, 0);
    const day = current.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;

    const start = new Date(current);
    start.setDate(current.getDate() + diffToMonday);
    start.setHours(0, 0, 0, 0);

    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);

    return { start, end };
  }

  private generateBookingNo(tenantId: number): string {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `B${tenantId}${date}${random}`;
  }

  private generateVerifyCode(): string {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
  }

  private async getNextWaitlistOrder(
    tx: Prisma.TransactionClient | PrismaService,
    scheduleId: number,
  ) {
    const count = await tx.booking.count({
      where: {
        scheduleId,
        status: 'WAITLIST',
      },
    });

    return count + 1;
  }

  private async promoteWaitlist(
    tx: Prisma.TransactionClient | PrismaService,
    scheduleId: number,
  ) {
    const schedule = await tx.courseSchedule.findFirst({
      where: { id: scheduleId, status: 'SCHEDULED' },
    });

    if (!schedule || schedule.bookedCount >= schedule.maxStudents) {
      return null;
    }

    const waitlist = await tx.booking.findMany({
      where: { scheduleId, status: 'WAITLIST' },
      orderBy: [{ waitlistOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        memberCard: {
          include: {
            template: true,
          },
        },
      },
    });

    for (const candidate of waitlist) {
      try {
        const memberCard = await this.validatePromotionMemberCard(
          tx,
          candidate.tenantId,
          candidate.userId,
          candidate.memberCardId,
        );
        const courseEntitlement = await this.validatePromotionCourseEntitlement(
          tx,
          candidate.tenantId,
          candidate.userId,
          schedule.courseId,
          candidate.courseEntitlementId,
        );

        await tx.booking.update({
          where: { id: candidate.id },
          data: {
            status: 'CONFIRMED',
            waitlistOrder: null,
            verifyCode: this.generateVerifyCode(),
          },
        });

        await tx.courseSchedule.update({
          where: { id: scheduleId },
          data: { bookedCount: { increment: 1 } },
        });

        if (memberCard && memberCard.template?.type === 'TIMES') {
          await tx.memberCard.update({
            where: { id: memberCard.id },
            data: { remainingTimes: { decrement: 1 } },
          });
        }

        if (courseEntitlement) {
          await this.consumeCourseEntitlement(tx, courseEntitlement.id);
        }

        await this.scheduleNotificationService.createForWaitlistPromoted(tx, {
          tenantId: candidate.tenantId,
          scheduleId,
          bookingId: candidate.id,
          userId: candidate.userId,
        });
        await this.normalizeWaitlistOrders(tx, scheduleId);
        return candidate.id;
      } catch (error) {
        await tx.booking.update({
          where: { id: candidate.id },
          data: {
            status: 'CANCELLED',
            waitlistOrder: null,
            cancelReason:
              error instanceof BadRequestException
                ? '候补递补失败，会员卡不可用'
                : '候补递补失败',
            cancelledAt: new Date(),
          },
        });
      }
    }

    await this.normalizeWaitlistOrders(tx, scheduleId);
    return null;
  }

  private async validatePromotionMemberCard(
    tx: Prisma.TransactionClient | PrismaService,
    tenantId: number,
    userId: number,
    memberCardId?: number | null,
  ) {
    if (!memberCardId) {
      return null;
    }

    const memberCard = await tx.memberCard.findFirst({
      where: { id: memberCardId, tenantId, userId, status: 1 },
      include: { template: true },
    });

    if (!memberCard) {
      throw new BadRequestException('会员卡不可用');
    }

    if (
      memberCard.template?.type === 'TIMES' &&
      memberCard.remainingTimes !== null &&
      memberCard.remainingTimes <= 0
    ) {
      throw new BadRequestException('会员卡剩余次数不足');
    }

    if (memberCard.expiredAt && memberCard.expiredAt < new Date()) {
      throw new BadRequestException('会员卡已过期');
    }

    return memberCard;
  }

  private async validatePromotionCourseEntitlement(
    tx: Prisma.TransactionClient | PrismaService,
    tenantId: number,
    userId: number,
    courseId: number,
    courseEntitlementId?: number | null,
  ) {
    if (!courseEntitlementId) {
      return null;
    }

    return this.validateCourseEntitlementForBooking(
      tx,
      tenantId,
      userId,
      courseId,
      courseEntitlementId,
    );
  }

  private async validateCourseEntitlementForBooking(
    tx: Prisma.TransactionClient | PrismaService,
    tenantId: number,
    userId: number,
    courseId: number,
    courseEntitlementId: number,
  ) {
    const courseEntitlement = await tx.courseEntitlement.findFirst({
      where: {
        id: courseEntitlementId,
        tenantId,
        userId,
        courseId,
        status: 'ACTIVE',
        remainingUses: { gt: 0 },
      },
    });

    if (!courseEntitlement) {
      throw new BadRequestException('课程权益不可用');
    }

    return courseEntitlement;
  }

  private async consumeCourseEntitlement(
    tx: Prisma.TransactionClient | PrismaService,
    courseEntitlementId: number,
  ) {
    const courseEntitlement = await tx.courseEntitlement.findFirst({
      where: {
        id: courseEntitlementId,
        status: 'ACTIVE',
        remainingUses: { gt: 0 },
      },
    });

    if (!courseEntitlement) {
      throw new BadRequestException('课程权益不可用');
    }

    const result = await tx.courseEntitlement.updateMany({
      where: {
        id: courseEntitlementId,
        status: 'ACTIVE',
        remainingUses: courseEntitlement.remainingUses,
      },
      data: {
        remainingUses: { decrement: 1 },
        status: courseEntitlement.remainingUses <= 1 ? 'USED' : 'ACTIVE',
      },
    });

    if (result.count === 0) {
      throw new BadRequestException('课程权益已被使用，请刷新后重试');
    }
  }

  private async normalizeWaitlistOrders(
    tx: Prisma.TransactionClient | PrismaService,
    scheduleId: number,
  ) {
    const waitlist = await tx.booking.findMany({
      where: { scheduleId, status: 'WAITLIST' },
      select: { id: true, waitlistOrder: true },
      orderBy: [{ waitlistOrder: 'asc' }, { createdAt: 'asc' }],
    });

    for (const [index, item] of waitlist.entries()) {
      const waitlistOrder = index + 1;
      if (item.waitlistOrder === waitlistOrder) {
        continue;
      }

      await tx.booking.update({
        where: { id: item.id },
        data: { waitlistOrder },
      });
    }
  }
}
