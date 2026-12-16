import { ScheduleNotificationService } from './schedule-notification.service';

describe('ScheduleNotificationService', () => {
  const prisma = {
    booking: {
      findMany: jest.fn(),
    },
    scheduleNotificationTask: {
      create: jest.fn(),
      createMany: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  } as any;

  let service: ScheduleNotificationService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ScheduleNotificationService(prisma);
    prisma.booking.findMany.mockResolvedValue([]);
    prisma.scheduleNotificationTask.create.mockResolvedValue({ id: 1 });
    prisma.scheduleNotificationTask.createMany.mockResolvedValue({ count: 0 });
    prisma.scheduleNotificationTask.findMany.mockResolvedValue([]);
    prisma.scheduleNotificationTask.count.mockResolvedValue(0);
    prisma.scheduleNotificationTask.findFirst.mockResolvedValue(null);
    prisma.scheduleNotificationTask.update.mockResolvedValue({ id: 1 });
  });

  it('creates schedule change notification tasks for active bookings', async () => {
    prisma.booking.findMany.mockResolvedValueOnce([
      {
        id: 21,
        tenantId: 1,
        scheduleId: 101,
        userId: 8,
        status: 'CONFIRMED',
      },
    ]);

    const result = await service.createForScheduleChange(prisma, {
      tenantId: 1,
      scheduleId: 101,
      changeLogId: 5,
      actionType: 'RESCHEDULE',
      scope: 'single',
      reason: 'Coach update',
    });

    expect(prisma.scheduleNotificationTask.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [
          expect.objectContaining({
            tenantId: 1,
            scheduleId: 101,
            changeLogId: 5,
            bookingId: 21,
            userId: 8,
            notificationType: 'RESCHEDULE_NOTICE',
          }),
        ],
      }),
    );
    expect(result).toEqual({ count: 1 });
  });

  it('creates waitlist promoted task', async () => {
    await service.createForWaitlistPromoted(prisma, {
      tenantId: 1,
      scheduleId: 101,
      bookingId: 21,
      userId: 8,
    });

    expect(prisma.scheduleNotificationTask.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenantId: 1,
        scheduleId: 101,
        bookingId: 21,
        userId: 8,
        notificationType: 'WAITLIST_PROMOTED',
      }),
    });
  });
});
