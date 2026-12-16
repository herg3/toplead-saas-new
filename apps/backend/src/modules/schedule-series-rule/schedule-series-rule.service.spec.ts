import { ScheduleSeriesRuleService } from './schedule-series-rule.service';

describe('ScheduleSeriesRuleService', () => {
  const tx = {
    scheduleSeriesRule: {
      update: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
    },
    scheduleSeries: {
      updateMany: jest.fn(),
    },
    courseSchedule: {
      update: jest.fn(),
    },
    booking: {
      updateMany: jest.fn(),
    },
    scheduleChangeLog: {
      create: jest.fn(),
    },
    scheduleExceptionRule: {
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  const prisma = {
    scheduleSeriesRule: {
      findFirst: jest.fn(),
    },
    scheduleExceptionRule: {
      findFirst: jest.fn(),
    },
    booking: {
      findMany: jest.fn(),
    },
    courseSchedule: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
    },
    coach: {
      findFirst: jest.fn(),
    },
    scheduleResource: {
      findFirst: jest.fn(),
    },
    $transaction: jest.fn(),
  } as any;

  const schedulePolicyService = {
    assertScheduleAllowed: jest.fn(),
  } as any;

  const scheduleNotificationService = {
    findActiveBookings: jest.fn(),
    createForScheduleChange: jest.fn(),
  } as any;

  let service: ScheduleSeriesRuleService;

  beforeEach(() => {
    jest.clearAllMocks();

    service = new ScheduleSeriesRuleService(
      prisma,
      schedulePolicyService,
      scheduleNotificationService,
    );

    prisma.scheduleSeriesRule.findFirst.mockResolvedValue({
      id: 9,
      tenantId: 1,
      courseId: 1,
      coachId: 2,
      resourceId: 5,
      startDate: new Date('2099-04-01T00:00:00.000Z'),
      endDate: new Date('2099-04-30T00:00:00.000Z'),
      startTime: '10:00',
      endTime: '11:00',
      location: 'Room A',
      maxStudents: 12,
      status: 'ACTIVE',
      course: {
        id: 1,
        allowedCoachIds: JSON.stringify([2, 3]),
      },
      seriesRule: undefined,
    });
    prisma.courseSchedule.findMany.mockResolvedValue([
      {
        id: 101,
        tenantId: 1,
        courseId: 1,
        coachId: 2,
        seriesId: 20,
        resourceId: 5,
        startTime: new Date('2099-04-08T10:00:00.000Z'),
        endTime: new Date('2099-04-08T11:00:00.000Z'),
        location: 'Room A',
        maxStudents: 12,
        status: 'SCHEDULED',
      },
    ]);
    prisma.courseSchedule.findFirst.mockResolvedValue({
      id: 101,
      tenantId: 1,
      courseId: 1,
      coachId: 2,
      seriesId: 20,
      resourceId: 5,
      startTime: new Date('2099-04-08T10:00:00.000Z'),
      endTime: new Date('2099-04-08T11:00:00.000Z'),
      location: 'Room A',
      maxStudents: 12,
      status: 'SCHEDULED',
    });
    prisma.courseSchedule.count.mockResolvedValue(0);
    prisma.scheduleExceptionRule.findFirst.mockResolvedValue(null);
    prisma.booking.findMany.mockResolvedValue([]);
    prisma.coach.findFirst.mockResolvedValue({ id: 3, tenantId: 1, status: 1 });
    prisma.scheduleResource.findFirst.mockResolvedValue({ id: 6, tenantId: 1, status: 1 });
    schedulePolicyService.assertScheduleAllowed.mockResolvedValue(undefined);
    scheduleNotificationService.findActiveBookings.mockResolvedValue([]);
    scheduleNotificationService.createForScheduleChange.mockResolvedValue({ count: 0 });

    tx.scheduleSeriesRule.update.mockResolvedValue({ id: 9, status: 'ACTIVE' });
    tx.scheduleSeriesRule.create.mockResolvedValue({ id: 9 });
    tx.scheduleSeriesRule.findFirst.mockResolvedValue({ id: 9 });
    tx.scheduleSeries.updateMany.mockResolvedValue({ count: 1 });
    tx.courseSchedule.update.mockResolvedValue({
      id: 101,
      coachId: 3,
      resourceId: 6,
      startTime: new Date('2099-04-08T12:00:00.000Z'),
      endTime: new Date('2099-04-08T13:00:00.000Z'),
      location: 'Room B',
      maxStudents: 16,
      status: 'SCHEDULED',
    });
    tx.booking.updateMany.mockResolvedValue({ count: 0 });
    tx.scheduleChangeLog.create.mockResolvedValue({ id: 77 });
    tx.scheduleExceptionRule.create.mockResolvedValue({ id: 700 });
    tx.scheduleExceptionRule.update.mockResolvedValue({ id: 700, status: 'REVOKED' });
    prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));
  });

  it('updates rule and future schedules together', async () => {
    await service.updateRule(
      1,
      9,
      {
        coachId: 3,
        resourceId: 6,
        location: 'Room B',
        maxStudents: 16,
      },
      { id: 99, role: 'OWNER' },
    );

    expect(schedulePolicyService.assertScheduleAllowed).toHaveBeenCalledWith(
      1,
      3,
      new Date('2099-04-08T10:00:00.000Z'),
      new Date('2099-04-08T11:00:00.000Z'),
    );
    expect(tx.scheduleSeriesRule.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 9 },
        data: expect.objectContaining({
          coachId: 3,
          resourceId: 6,
          location: 'Room B',
          maxStudents: 16,
        }),
      }),
    );
    expect(tx.courseSchedule.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 101 },
        data: expect.objectContaining({
          coachId: 3,
          resourceId: 6,
          location: 'Room B',
          maxStudents: 16,
        }),
      }),
    );
  });

  it('creates cancel exception and applies it to schedule', async () => {
    const result = await service.createException(
      1,
      {
        seriesRuleId: 9,
        targetDate: '2099-04-08',
        actionType: 'CANCEL',
        reason: 'Holiday',
      },
      { id: 99, role: 'OWNER' },
    );

    expect(tx.booking.updateMany).toHaveBeenCalledTimes(1);
    expect(tx.courseSchedule.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 101 },
        data: { status: 'CANCELLED' },
      }),
    );
    expect(scheduleNotificationService.createForScheduleChange).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        tenantId: 1,
        scheduleId: 101,
        actionType: 'SUSPEND',
      }),
    );
    expect(result).toEqual({ id: 700 });
  });

  it('revokes exception and restores baseline schedule', async () => {
    prisma.scheduleExceptionRule.findFirst
      .mockResolvedValueOnce({
        id: 700,
        tenantId: 1,
        seriesRuleId: 9,
        scheduleId: 101,
        targetDate: new Date('2099-04-08T00:00:00.000Z'),
        actionType: 'RESCHEDULE',
        newCoachId: 3,
        newResourceId: 6,
        newStartTime: new Date('2099-04-08T12:00:00.000Z'),
        newEndTime: new Date('2099-04-08T13:00:00.000Z'),
        reason: 'Adjust',
        status: 'ACTIVE',
        seriesRule: {
          id: 9,
          courseId: 1,
          coachId: 2,
          resourceId: 5,
          startTime: '10:00',
          endTime: '11:00',
          location: 'Room A',
          maxStudents: 12,
          course: {
            id: 1,
            allowedCoachIds: JSON.stringify([2, 3]),
          },
        },
      });

    await service.removeException(1, 700, { id: 99, role: 'OWNER' });

    expect(tx.courseSchedule.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 101 },
        data: expect.objectContaining({
          coachId: 2,
          resourceId: 5,
          location: 'Room A',
          maxStudents: 12,
          status: 'SCHEDULED',
        }),
      }),
    );
    expect(tx.scheduleExceptionRule.update).toHaveBeenCalledWith({
      where: { id: 700 },
      data: { status: 'REVOKED' },
    });
  });

  it('previews pause rule impact without cancelling generated schedules', async () => {
    prisma.courseSchedule.findMany.mockResolvedValueOnce([
      {
        id: 101,
        tenantId: 1,
        courseId: 1,
        coachId: 2,
        seriesId: 20,
        resourceId: 5,
        startTime: new Date('2099-04-08T10:00:00.000Z'),
        endTime: new Date('2099-04-08T11:00:00.000Z'),
        location: 'Room A',
        maxStudents: 12,
        status: 'SCHEDULED',
      },
    ]);
    prisma.booking.findMany.mockResolvedValueOnce([
      { userId: 11, status: 'CONFIRMED' },
      { userId: 12, status: 'WAITLIST' },
    ]);

    const result = await service.previewRuleChange(1, 9, {
      actionType: 'PAUSE',
    });

    expect(result).toEqual(
      expect.objectContaining({
        actionType: 'PAUSE',
        affectedSchedules: 1,
        affectedBookings: 1,
        affectedWaitlists: 1,
        canApply: true,
      }),
    );
  });

  it('previews exception cancel impact with notifications', async () => {
    prisma.booking.findMany.mockResolvedValueOnce([
      { userId: 11, status: 'CONFIRMED' },
      { userId: 12, status: 'PENDING' },
    ]);

    const result = await service.previewRuleChange(1, 9, {
      actionType: 'CREATE_EXCEPTION',
      targetDate: '2099-04-08',
      exceptionActionType: 'CANCEL',
    });

    expect(result).toEqual(
      expect.objectContaining({
        actionType: 'CREATE_EXCEPTION',
        exceptionActionType: 'CANCEL',
        affectedSchedules: 1,
        affectedBookings: 2,
        notifyUsers: 2,
        requiresConfirmation: true,
        canApply: true,
      }),
    );
  });
});
