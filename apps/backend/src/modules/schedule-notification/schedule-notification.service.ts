import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { QueryScheduleNotificationDto } from './dto';

type NotificationTx = Prisma.TransactionClient | PrismaService;

type BookingSnapshot = {
  id: number;
  tenantId: number;
  scheduleId: number;
  userId: number;
  status: string;
};

type ScheduleChangeNotificationMeta = {
  tenantId: number;
  scheduleId: number;
  changeLogId: number;
  actionType: 'RESCHEDULE' | 'SUBSTITUTE' | 'SUSPEND';
  scope: string;
  reason?: string;
  beforeStartTime?: Date | null;
  afterStartTime?: Date | null;
  beforeEndTime?: Date | null;
  afterEndTime?: Date | null;
  beforeCoachId?: number | null;
  afterCoachId?: number | null;
  bookings?: BookingSnapshot[];
};

type WaitlistPromotedMeta = {
  tenantId: number;
  scheduleId: number;
  bookingId: number;
  userId: number;
};

@Injectable()
export class ScheduleNotificationService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(tenantId: number, query: QueryScheduleNotificationDto) {
    return this.findWithWhere(tenantId, {
      status: query.status,
      notificationType: query.notificationType,
      userId: query.userId,
      scheduleId: query.scheduleId,
      courseId: query.courseId,
      unreadOnly: query.unreadOnly,
      page: query.page,
      pageSize: query.pageSize,
    });
  }

  async findMy(tenantId: number, userId: number, query: QueryScheduleNotificationDto) {
    return this.findWithWhere(tenantId, {
      status: query.status,
      notificationType: query.notificationType,
      userId,
      scheduleId: query.scheduleId,
      courseId: query.courseId,
      unreadOnly: query.unreadOnly,
      page: query.page,
      pageSize: query.pageSize,
    });
  }

  async markAsRead(tenantId: number, userId: number, id: number) {
    const item = await this.prisma.scheduleNotificationTask.findFirst({
      where: { id, tenantId, userId },
    });

    if (!item) {
      throw new NotFoundException('Notification task not found');
    }

    return this.prisma.scheduleNotificationTask.update({
      where: { id },
      data: {
        status: item.status === 'PENDING' ? 'READ' : item.status,
        readAt: item.readAt || new Date(),
      },
    });
  }

  async createForScheduleChange(tx: NotificationTx, meta: ScheduleChangeNotificationMeta) {
    const bookings =
      meta.bookings || (await this.findActiveBookings(tx, meta.tenantId, meta.scheduleId));

    if (!bookings.length) {
      return { count: 0 };
    }

    const notificationType = this.getScheduleChangeNotificationType(meta.actionType);
    const now = new Date();

    await tx.scheduleNotificationTask.createMany({
      data: bookings.map((booking) => ({
        tenantId: meta.tenantId,
        scheduleId: meta.scheduleId,
        changeLogId: meta.changeLogId,
        bookingId: booking.id,
        userId: booking.userId,
        notificationType,
        channel: 'IN_APP',
        status: 'PENDING',
        payloadJson: JSON.stringify({
          actionType: meta.actionType,
          scope: meta.scope,
          reason: meta.reason || null,
          bookingStatus: booking.status,
          beforeStartTime: meta.beforeStartTime?.toISOString() || null,
          afterStartTime: meta.afterStartTime?.toISOString() || null,
          beforeEndTime: meta.beforeEndTime?.toISOString() || null,
          afterEndTime: meta.afterEndTime?.toISOString() || null,
          beforeCoachId: meta.beforeCoachId ?? null,
          afterCoachId: meta.afterCoachId ?? null,
        }),
        createdAt: now,
        updatedAt: now,
      })),
    });

    return { count: bookings.length };
  }

  async createForWaitlistPromoted(tx: NotificationTx, meta: WaitlistPromotedMeta) {
    return tx.scheduleNotificationTask.create({
      data: {
        tenantId: meta.tenantId,
        scheduleId: meta.scheduleId,
        bookingId: meta.bookingId,
        userId: meta.userId,
        notificationType: 'WAITLIST_PROMOTED',
        channel: 'IN_APP',
        status: 'PENDING',
        payloadJson: JSON.stringify({
          scheduleId: meta.scheduleId,
          bookingId: meta.bookingId,
        }),
      },
    });
  }

  async findActiveBookings(tx: NotificationTx, tenantId: number, scheduleId: number) {
    return tx.booking.findMany({
      where: {
        tenantId,
        scheduleId,
        status: { in: ['PENDING', 'CONFIRMED', 'WAITLIST'] },
      },
      select: {
        id: true,
        tenantId: true,
        scheduleId: true,
        userId: true,
        status: true,
      },
    });
  }

  private async findWithWhere(
    tenantId: number,
    input: {
      status?: string;
      notificationType?: string;
      userId?: number;
      scheduleId?: number;
      courseId?: number;
      unreadOnly?: boolean;
      page?: number;
      pageSize?: number;
    },
  ) {
    const page = input.page || 1;
    const pageSize = input.pageSize || 20;
    const skip = (page - 1) * pageSize;

    const where: Prisma.ScheduleNotificationTaskWhereInput = {
      tenantId,
      ...(input.status ? { status: input.status } : {}),
      ...(input.notificationType ? { notificationType: input.notificationType } : {}),
      ...(input.userId ? { userId: input.userId } : {}),
      ...(input.scheduleId ? { scheduleId: input.scheduleId } : {}),
      ...(input.courseId ? { schedule: { courseId: input.courseId } } : {}),
      ...(input.unreadOnly ? { readAt: null } : {}),
    };

    const [list, total] = await Promise.all([
      this.prisma.scheduleNotificationTask.findMany({
        where,
        include: {
          user: {
            select: { id: true, nickname: true, phone: true, avatar: true },
          },
          booking: {
            select: { id: true, bookingNo: true, status: true, waitlistOrder: true },
          },
          schedule: {
            select: {
              id: true,
              startTime: true,
              endTime: true,
              location: true,
              course: {
                select: { id: true, name: true, coverImage: true },
              },
              coach: {
                select: { id: true, name: true, avatar: true },
              },
            },
          },
          changeLog: {
            select: {
              id: true,
              actionType: true,
              scope: true,
              reason: true,
              beforeStartTime: true,
              afterStartTime: true,
              beforeEndTime: true,
              afterEndTime: true,
            },
          },
        },
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.scheduleNotificationTask.count({ where }),
    ]);

    return {
      list,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  private getScheduleChangeNotificationType(
    actionType: ScheduleChangeNotificationMeta['actionType'],
  ) {
    if (actionType === 'SUSPEND') {
      return 'SUSPEND_NOTICE';
    }

    if (actionType === 'SUBSTITUTE') {
      return 'SUBSTITUTE_NOTICE';
    }

    return 'RESCHEDULE_NOTICE';
  }
}
