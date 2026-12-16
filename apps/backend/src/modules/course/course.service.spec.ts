import { CourseService } from './course.service';

describe('CourseService', () => {
  const tx = {
    courseSchedule: {
      update: jest.fn(),
      count: jest.fn(),
    },
    booking: {
      updateMany: jest.fn(),
      findMany: jest.fn(),
      groupBy: jest.fn(),
    },
    scheduleSeries: {
      delete: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
    },
    scheduleSeriesRule: {
      create: jest.fn(),
      update: jest.fn(),
      findFirst: jest.fn(),
    },
    scheduleExceptionRule: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    scheduleChangeLog: {
      create: jest.fn(),
    },
  };

  const prisma = {
    store: { findFirst: jest.fn() },
    course: {
      findFirst: jest.fn(),
    },
    coach: {
      findFirst: jest.fn(),
    },
    scheduleResource: {
      findFirst: jest.fn(),
    },
    courseSchedule: {
      count: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
    scheduleSeries: {
      create: jest.fn(),
      findFirst: jest.fn(),
    },
    scheduleSeriesRule: {
      create: jest.fn(),
      update: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
    },
    scheduleExceptionRule: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    booking: {
      updateMany: jest.fn(),
      findMany: jest.fn(),
      groupBy: jest.fn(),
    },
    scheduleNotificationTask: {
      count: jest.fn(),
    },
    scheduleChangeLog: {
      create: jest.fn(),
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

  const scheduleSeriesRuleService = {
    createRuleSource: jest.fn(),
    splitRuleSource: jest.fn(),
    syncRuleSource: jest.fn(),
    markRuleEndedFromDate: jest.fn(),
    markRuleEnded: jest.fn(),
    upsertExceptionForSchedule: jest.fn(),
    getRuleIdBySeriesId: jest.fn(),
  } as any;

  const uploadService = {
    createResponseSignedUrl: jest.fn((value?: string | null) => value || ''),
  } as any;

  const publicCacheService = {
    getCourseScheduleDetail: jest.fn((_tenantId: number, _id: number, loader: () => Promise<any>) => loader()),
    getCourseScheduleList: jest.fn((_tenantId: number, _options: any, loader: () => Promise<any>) => loader()),
    invalidateCoursePublic: jest.fn(),
  } as any;

  let service: CourseService;

  beforeEach(() => {
    jest.clearAllMocks();

    service = new CourseService(
      prisma,
      publicCacheService,
      schedulePolicyService,
      scheduleNotificationService,
      scheduleSeriesRuleService,
      uploadService,
    );
    publicCacheService.invalidateCoursePublic.mockResolvedValue(0);

    prisma.course.findFirst.mockResolvedValue({
      id: 1,
      tenantId: 1,
      status: 1,
      maxStudents: 10,
      allowedCoachIds: null,
    });
    prisma.coach.findFirst.mockResolvedValue({ id: 2, tenantId: 1, status: 1 });
    prisma.scheduleResource.findFirst.mockResolvedValue({ id: 5, tenantId: 1, status: 1 });
    prisma.courseSchedule.count.mockResolvedValue(0);
    prisma.courseSchedule.create.mockResolvedValue({ id: 100 });
    prisma.courseSchedule.update.mockResolvedValue({
      id: 101,
      seriesId: null,
      coachId: 3,
      startTime: new Date('2099-04-06T12:00:00.000Z'),
      endTime: new Date('2099-04-06T13:00:00.000Z'),
      location: 'Room B',
      maxStudents: 12,
      status: 'SCHEDULED',
      course: { id: 1, name: 'Boxing' },
      coach: { id: 3, name: 'Coach B' },
    });
    prisma.scheduleSeries.create.mockResolvedValue({ id: 501 });
    prisma.scheduleSeries.findFirst.mockResolvedValue({ id: 20, tenantId: 1, ruleId: 900 });
    prisma.scheduleSeriesRule.create.mockResolvedValue({ id: 900 });
    tx.scheduleSeries.create.mockResolvedValue({ id: 888 });
    tx.scheduleSeries.findFirst.mockResolvedValue({ id: 20, ruleId: 900 });
    tx.scheduleSeriesRule.findFirst.mockResolvedValue({ id: 900 });
    tx.scheduleSeriesRule.create.mockResolvedValue({ id: 901 });
    tx.scheduleSeriesRule.update.mockResolvedValue({ id: 900 });
    tx.scheduleExceptionRule.findFirst.mockResolvedValue(null);
    tx.scheduleExceptionRule.create.mockResolvedValue({ id: 700 });
    tx.scheduleExceptionRule.update.mockResolvedValue({ id: 700 });
    tx.courseSchedule.update.mockResolvedValue(undefined);
    tx.courseSchedule.count.mockResolvedValue(0);
    tx.booking.updateMany.mockResolvedValue({ count: 0 });
    prisma.booking.findMany.mockResolvedValue([]);
    prisma.booking.groupBy.mockResolvedValue([]);
    prisma.scheduleNotificationTask.count.mockResolvedValue(0);
    prisma.scheduleSeriesRule.count.mockResolvedValue(0);
    prisma.scheduleExceptionRule.count.mockResolvedValue(0);
    tx.scheduleSeries.delete.mockResolvedValue(undefined);
    tx.scheduleSeries.update.mockResolvedValue({
      id: 20,
      startDate: new Date('2099-04-08T14:00:00.000Z'),
      endDate: new Date('2099-04-15T14:00:00.000Z'),
    });
    tx.scheduleChangeLog.create.mockResolvedValue({ id: 1 });
    prisma.scheduleChangeLog.create.mockResolvedValue({ id: 1 });
    scheduleNotificationService.findActiveBookings.mockResolvedValue([]);
    scheduleNotificationService.createForScheduleChange.mockResolvedValue({ count: 0 });
    scheduleSeriesRuleService.createRuleSource.mockResolvedValue({ id: 900 });
    scheduleSeriesRuleService.splitRuleSource.mockResolvedValue({ id: 901 });
    scheduleSeriesRuleService.syncRuleSource.mockResolvedValue({ id: 900 });
    scheduleSeriesRuleService.markRuleEndedFromDate.mockResolvedValue({ id: 900 });
    scheduleSeriesRuleService.markRuleEnded.mockResolvedValue({ id: 900 });
    scheduleSeriesRuleService.upsertExceptionForSchedule.mockResolvedValue({ id: 700 });
    scheduleSeriesRuleService.getRuleIdBySeriesId.mockResolvedValue(900);
    prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));
    schedulePolicyService.assertScheduleAllowed.mockResolvedValue(undefined);
  });

  it('checks schedule policy before creating owner schedule', async () => {
    await service.createSchedule(1, {
      courseId: 1,
      coachId: 2,
      resourceId: 5,
      startTime: '2099-04-06T10:00:00.000Z',
      endTime: '2099-04-06T11:00:00.000Z',
      location: 'Room A',
      maxStudents: 8,
    });

    expect(schedulePolicyService.assertScheduleAllowed).toHaveBeenCalledWith(
      1,
      2,
      new Date('2099-04-06T10:00:00.000Z'),
      new Date('2099-04-06T11:00:00.000Z'),
    );
    expect(prisma.scheduleResource.findFirst).toHaveBeenCalledWith({
      where: { id: 5, tenantId: 1, status: 1 },
    });
    expect(prisma.courseSchedule.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          resourceId: 5,
        }),
      }),
    );
  });

  it('rejects scheduling when the selected resource conflicts', async () => {
    prisma.courseSchedule.count.mockResolvedValueOnce(1);

    await expect(
      service.createSchedule(1, {
        courseId: 1,
        coachId: 2,
        resourceId: 5,
        startTime: '2099-04-06T10:00:00.000Z',
        endTime: '2099-04-06T11:00:00.000Z',
        location: 'Room A',
        maxStudents: 8,
      }),
    ).rejects.toThrow('教练或场地资源');
  });

  it('rejects scheduling with coach outside allowed coach matrix', async () => {
    prisma.course.findFirst.mockResolvedValueOnce({
      id: 1,
      tenantId: 1,
      status: 1,
      maxStudents: 10,
      allowedCoachIds: JSON.stringify([9]),
    });

    await expect(
      service.createSchedule(1, {
        courseId: 1,
        coachId: 2,
        startTime: '2099-04-06T10:00:00.000Z',
        endTime: '2099-04-06T11:00:00.000Z',
        location: 'Room A',
        maxStudents: 8,
      }),
    ).rejects.toThrow('该教练未绑定当前课程，不允许排课');
  });

  it('creates a schedule series for recurring schedules', async () => {
    const result = await service.batchCreateSchedule(1, {
      courseId: 1,
      coachId: 2,
      dates: ['2099-04-06', '2099-04-08'],
      startTime: '10:00',
      endTime: '11:00',
      location: 'Room A',
      maxStudents: 12,
    });

    expect(scheduleSeriesRuleService.createRuleSource).toHaveBeenCalledTimes(1);
    expect(prisma.scheduleSeries.create).toHaveBeenCalledTimes(1);
    expect(prisma.scheduleSeries.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          ruleId: 900,
        }),
      }),
    );
    expect(prisma.courseSchedule.create).toHaveBeenCalledTimes(2);
    expect(prisma.courseSchedule.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        data: expect.objectContaining({
          seriesId: 501,
          location: 'Room A',
          maxStudents: 12,
        }),
      }),
    );
    expect(result).toEqual(
      expect.objectContaining({
        success: 2,
        failed: 0,
        seriesId: 501,
      }),
    );
  });

  it('updates only the selected schedule when applyScope is single', async () => {
    prisma.courseSchedule.findFirst.mockResolvedValueOnce({
      id: 101,
      tenantId: 1,
      courseId: 1,
      coachId: 2,
      seriesId: null,
      startTime: new Date('2099-04-06T10:00:00.000Z'),
      endTime: new Date('2099-04-06T11:00:00.000Z'),
      location: 'Room A',
      maxStudents: 10,
      status: 'SCHEDULED',
    });

    const result = await service.updateSchedule(1, 101, {
      coachId: 3,
      startTime: '2099-04-06T12:00:00.000Z',
      endTime: '2099-04-06T13:00:00.000Z',
      location: 'Room B',
      maxStudents: 12,
      applyScope: 'single',
    });

    expect(schedulePolicyService.assertScheduleAllowed).toHaveBeenCalledWith(
      1,
      3,
      new Date('2099-04-06T12:00:00.000Z'),
      new Date('2099-04-06T13:00:00.000Z'),
    );
    expect(prisma.courseSchedule.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 101 },
        data: expect.objectContaining({
          coachId: 3,
          location: 'Room B',
          maxStudents: 12,
        }),
      }),
    );
    expect(prisma.scheduleChangeLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actionType: 'RESCHEDULE',
          scope: 'single',
        }),
      }),
    );
    expect(scheduleNotificationService.createForScheduleChange).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({
        tenantId: 1,
        scheduleId: 101,
        actionType: 'RESCHEDULE',
        scope: 'single',
      }),
    );
    expect(result).toEqual(
      expect.objectContaining({
        scope: 'single',
        affected: 1,
      }),
    );
  });

  it('rejects rescheduling when the target coach or resource has a conflict', async () => {
    prisma.courseSchedule.findFirst.mockResolvedValueOnce({
      id: 101,
      tenantId: 1,
      courseId: 1,
      coachId: 2,
      resourceId: 5,
      seriesId: null,
      startTime: new Date('2099-04-06T10:00:00.000Z'),
      endTime: new Date('2099-04-06T11:00:00.000Z'),
      location: 'Room A',
      maxStudents: 10,
      status: 'SCHEDULED',
    });
    prisma.courseSchedule.count.mockResolvedValueOnce(1);

    await expect(
      service.rescheduleSchedule(1, 101, {
        startTime: '2099-04-06T12:00:00.000Z',
        endTime: '2099-04-06T13:00:00.000Z',
        resourceId: 5,
        applyScope: 'single',
      }),
    ).rejects.toThrow('该时间段的教练或场地资源已冲突');

    expect(prisma.courseSchedule.update).not.toHaveBeenCalled();
  });

  it('rejects substitute when the target coach already has an overlapping schedule', async () => {
    prisma.courseSchedule.findFirst.mockResolvedValueOnce({
      id: 101,
      tenantId: 1,
      courseId: 1,
      coachId: 2,
      resourceId: 5,
      seriesId: null,
      startTime: new Date('2099-04-06T10:00:00.000Z'),
      endTime: new Date('2099-04-06T11:00:00.000Z'),
      location: 'Room A',
      maxStudents: 10,
      status: 'SCHEDULED',
    });
    prisma.coach.findFirst.mockResolvedValueOnce({ id: 9, tenantId: 1, status: 1 });
    prisma.courseSchedule.count.mockResolvedValueOnce(1);

    await expect(
      service.substituteSchedule(1, 101, {
        coachId: 9,
        applyScope: 'single',
      }),
    ).rejects.toThrow('该时间段的教练或场地资源已冲突');

    expect(prisma.courseSchedule.update).not.toHaveBeenCalled();
  });

  it('rejects substitute when the target coach is not allowed to teach the course', async () => {
    prisma.courseSchedule.findFirst.mockResolvedValueOnce({
      id: 101,
      tenantId: 1,
      courseId: 1,
      coachId: 2,
      resourceId: 5,
      seriesId: null,
      startTime: new Date('2099-04-06T10:00:00.000Z'),
      endTime: new Date('2099-04-06T11:00:00.000Z'),
      location: 'Room A',
      maxStudents: 10,
      status: 'SCHEDULED',
    });
    prisma.coach.findFirst.mockResolvedValueOnce({ id: 9, tenantId: 1, status: 1 });
    prisma.course.findFirst.mockResolvedValueOnce({
      id: 1,
      tenantId: 1,
      status: 1,
      maxStudents: 10,
      allowedCoachIds: JSON.stringify([2]),
    });

    await expect(
      service.substituteSchedule(1, 101, {
        coachId: 9,
        applyScope: 'single',
      }),
    ).rejects.toThrow('该教练未绑定当前课程，不允许排课');

    expect(prisma.courseSchedule.update).not.toHaveBeenCalled();
  });

  it('builds a schedule change preview with affected bookings and waitlists', async () => {
    prisma.courseSchedule.findFirst.mockResolvedValueOnce({
      id: 101,
      tenantId: 1,
      courseId: 1,
      coachId: 2,
      resourceId: 5,
      seriesId: null,
      startTime: new Date('2099-04-06T10:00:00.000Z'),
      endTime: new Date('2099-04-06T11:00:00.000Z'),
      location: 'Room A',
      maxStudents: 10,
      status: 'SCHEDULED',
    });
    prisma.booking.findMany.mockResolvedValueOnce([
      { userId: 11, status: 'CONFIRMED' },
      { userId: 12, status: 'WAITLIST' },
      { userId: 11, status: 'PENDING' },
    ]);

    const result = await service.previewScheduleChange(1, 101, {
      actionType: 'RESCHEDULE',
      applyScope: 'single',
      startTime: '2099-04-06T12:00:00.000Z',
      endTime: '2099-04-06T13:00:00.000Z',
      resourceId: 5,
    });

    expect(result).toEqual({
      actionType: 'RESCHEDULE',
      scope: 'single',
      seriesId: null,
      affectedSchedules: 1,
      affectedBookings: 2,
      affectedWaitlists: 1,
      notifyUsers: 2,
      requiresConfirmation: true,
      canApply: true,
      validationErrors: [],
    });
  });

  it('splits the series when updating current and future schedules', async () => {
    prisma.coach.findFirst.mockResolvedValue({ id: 3, tenantId: 1, status: 1 });
    prisma.courseSchedule.findFirst.mockResolvedValueOnce({
      id: 201,
      tenantId: 1,
      courseId: 1,
      coachId: 2,
      seriesId: 20,
      startTime: new Date('2099-04-08T10:00:00.000Z'),
      endTime: new Date('2099-04-08T11:00:00.000Z'),
      location: 'Room A',
      maxStudents: 10,
      status: 'SCHEDULED',
    });
    prisma.courseSchedule.findMany.mockResolvedValueOnce([
      {
        id: 201,
        tenantId: 1,
        courseId: 1,
        coachId: 2,
        seriesId: 20,
        startTime: new Date('2099-04-08T10:00:00.000Z'),
        endTime: new Date('2099-04-08T11:00:00.000Z'),
        location: 'Room A',
        maxStudents: 10,
        status: 'SCHEDULED',
      },
      {
        id: 202,
        tenantId: 1,
        courseId: 1,
        coachId: 2,
        seriesId: 20,
        startTime: new Date('2099-04-15T10:00:00.000Z'),
        endTime: new Date('2099-04-15T11:00:00.000Z'),
        location: 'Room A',
        maxStudents: 10,
        status: 'SCHEDULED',
      },
    ]);

    const result = await service.updateSchedule(1, 201, {
      coachId: 3,
      startTime: '2099-04-08T12:00:00.000Z',
      endTime: '2099-04-08T13:00:00.000Z',
      location: 'Room B',
      maxStudents: 12,
      applyScope: 'future',
    });

    expect(scheduleSeriesRuleService.splitRuleSource).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        tenantId: 1,
        ruleId: 900,
      }),
    );
    expect(tx.scheduleSeries.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          coachId: 3,
          ruleId: 901,
          location: 'Room B',
          maxStudents: 12,
        }),
      }),
    );
    expect(tx.courseSchedule.update).toHaveBeenCalledTimes(2);
    expect(tx.courseSchedule.update).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: { id: 201 },
        data: expect.objectContaining({
          coachId: 3,
          seriesId: 888,
          location: 'Room B',
          maxStudents: 12,
        }),
      }),
    );
    expect(tx.scheduleSeries.delete).toHaveBeenCalledWith({
      where: { id: 20 },
    });
    expect(tx.scheduleChangeLog.create).toHaveBeenCalledTimes(2);
    expect(result).toEqual({
      scope: 'future',
      affected: 2,
      seriesId: 888,
    });
  });

  it('updates the whole series template and all active instances', async () => {
    prisma.coach.findFirst.mockResolvedValue({ id: 3, tenantId: 1, status: 1 });
    prisma.courseSchedule.findFirst.mockResolvedValueOnce({
      id: 301,
      tenantId: 1,
      courseId: 1,
      coachId: 2,
      seriesId: 20,
      startTime: new Date('2099-04-08T10:00:00.000Z'),
      endTime: new Date('2099-04-08T11:00:00.000Z'),
      location: 'Room A',
      maxStudents: 10,
      status: 'SCHEDULED',
    });
    prisma.courseSchedule.findMany.mockResolvedValueOnce([
      {
        id: 301,
        tenantId: 1,
        courseId: 1,
        coachId: 2,
        seriesId: 20,
        startTime: new Date('2099-04-08T10:00:00.000Z'),
        endTime: new Date('2099-04-08T11:00:00.000Z'),
        location: 'Room A',
        maxStudents: 10,
        status: 'SCHEDULED',
      },
      {
        id: 302,
        tenantId: 1,
        courseId: 1,
        coachId: 2,
        seriesId: 20,
        startTime: new Date('2099-04-15T10:00:00.000Z'),
        endTime: new Date('2099-04-15T11:00:00.000Z'),
        location: 'Room A',
        maxStudents: 10,
        status: 'SCHEDULED',
      },
    ]);

    const result = await service.updateSchedule(1, 301, {
      coachId: 3,
      startTime: '2099-04-08T14:00:00.000Z',
      endTime: '2099-04-08T15:00:00.000Z',
      location: 'Room C',
      maxStudents: 14,
      applyScope: 'series',
    });

    expect(tx.courseSchedule.update).toHaveBeenCalledTimes(2);
    expect(tx.scheduleSeries.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 20 },
        data: expect.objectContaining({
          coachId: 3,
          location: 'Room C',
          maxStudents: 14,
        }),
      }),
    );
    expect(scheduleSeriesRuleService.syncRuleSource).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        tenantId: 1,
        ruleId: 900,
        coachId: 3,
      }),
    );
    expect(tx.scheduleChangeLog.create).toHaveBeenCalledTimes(2);
    expect(result).toEqual({
      scope: 'series',
      affected: 2,
      seriesId: 20,
    });
  });

  it('suspends future schedules in the same series', async () => {
    prisma.courseSchedule.findFirst.mockResolvedValueOnce({
      id: 401,
      tenantId: 1,
      courseId: 1,
      coachId: 2,
      seriesId: 20,
      startTime: new Date('2099-04-08T10:00:00.000Z'),
      endTime: new Date('2099-04-08T11:00:00.000Z'),
      location: 'Room A',
      maxStudents: 10,
      status: 'SCHEDULED',
    });
    prisma.courseSchedule.findMany.mockResolvedValueOnce([
      {
        id: 401,
        tenantId: 1,
        courseId: 1,
        coachId: 2,
        seriesId: 20,
        startTime: new Date('2099-04-08T10:00:00.000Z'),
        endTime: new Date('2099-04-08T11:00:00.000Z'),
        location: 'Room A',
        maxStudents: 10,
        status: 'SCHEDULED',
      },
      {
        id: 402,
        tenantId: 1,
        courseId: 1,
        coachId: 2,
        seriesId: 20,
        startTime: new Date('2099-04-15T10:00:00.000Z'),
        endTime: new Date('2099-04-15T11:00:00.000Z'),
        location: 'Room A',
        maxStudents: 10,
        status: 'SCHEDULED',
      },
    ]);

    const result = await service.suspendSchedule(
      1,
      401,
      { applyScope: 'future', reason: 'Coach leave' },
      { role: 'OWNER', id: 9 },
    );

    expect(tx.booking.updateMany).toHaveBeenCalledTimes(2);
    expect(tx.courseSchedule.update).toHaveBeenCalledTimes(2);
    expect(tx.scheduleChangeLog.create).toHaveBeenCalledTimes(2);
    expect(scheduleNotificationService.createForScheduleChange).toHaveBeenCalledTimes(2);
    expect(scheduleSeriesRuleService.markRuleEndedFromDate).toHaveBeenCalledWith(
      tx,
      1,
      900,
      new Date('2099-04-08T10:00:00.000Z'),
    );
    expect(result).toEqual({
      scope: 'future',
      affected: 2,
      seriesId: 20,
    });
  });

  it('builds schedule dashboard metrics with hotspots and conflicts', async () => {
    prisma.courseSchedule.findMany.mockResolvedValueOnce([
      {
        id: 1,
        tenantId: 1,
        courseId: 1,
        coachId: 2,
        resourceId: 5,
        startTime: new Date('2099-04-06T10:00:00.000Z'),
        endTime: new Date('2099-04-06T11:00:00.000Z'),
        bookedCount: 10,
        maxStudents: 10,
        status: 'SCHEDULED',
        course: { id: 1, name: 'Boxing', type: 'GROUP', coverImage: null },
        coach: { id: 2, name: 'Coach A', avatar: null },
        resource: { id: 5, name: 'Room A', type: 'ROOM', capacity: 12 },
      },
      {
        id: 2,
        tenantId: 1,
        courseId: 1,
        coachId: 2,
        resourceId: 6,
        startTime: new Date('2099-04-06T10:30:00.000Z'),
        endTime: new Date('2099-04-06T11:30:00.000Z'),
        bookedCount: 6,
        maxStudents: 10,
        status: 'SCHEDULED',
        course: { id: 1, name: 'Boxing', type: 'GROUP', coverImage: null },
        coach: { id: 2, name: 'Coach A', avatar: null },
        resource: { id: 6, name: 'Room B', type: 'ROOM', capacity: 15 },
      },
    ]);
    prisma.booking.groupBy.mockResolvedValueOnce([{ scheduleId: 1, _count: { scheduleId: 2 } }]);
    prisma.scheduleNotificationTask.count.mockResolvedValueOnce(3);
    prisma.scheduleSeriesRule.count.mockResolvedValueOnce(4).mockResolvedValueOnce(1);
    prisma.scheduleExceptionRule.count.mockResolvedValueOnce(2);

    const result = await service.getScheduleDashboard(1, {
      startDate: '2099-04-06',
      endDate: '2099-04-06',
    });

    expect(result.summary).toEqual(
      expect.objectContaining({
        totalSchedules: 2,
        fullSchedules: 1,
        waitlistSchedules: 1,
        conflictSchedules: 2,
        conflictCount: 1,
        pendingNotifications: 3,
        activeRules: 4,
        pausedRules: 1,
        exceptionCount: 2,
      }),
    );
    expect(result.hotspots[0]).toEqual(
      expect.objectContaining({
        id: 1,
        isFull: true,
        hasWaitlist: true,
      }),
    );
    expect(result.conflicts[0]).toEqual(
      expect.objectContaining({
        type: 'COACH',
        coachId: 2,
      }),
    );
  });

  it('returns grouped timeline data and paged conflicts', async () => {
    const schedules = [
      {
        id: 1,
        tenantId: 1,
        courseId: 1,
        coachId: 2,
        resourceId: 5,
        startTime: new Date('2099-04-06T10:00:00.000Z'),
        endTime: new Date('2099-04-06T11:00:00.000Z'),
        bookedCount: 10,
        maxStudents: 10,
        status: 'SCHEDULED',
        location: 'Room A',
        course: { id: 1, name: 'Boxing', type: 'GROUP', coverImage: null },
        coach: { id: 2, name: 'Coach A', avatar: null },
        resource: { id: 5, name: 'Room A', type: 'ROOM', capacity: 12 },
      },
      {
        id: 2,
        tenantId: 1,
        courseId: 2,
        coachId: 3,
        resourceId: 5,
        startTime: new Date('2099-04-06T10:30:00.000Z'),
        endTime: new Date('2099-04-06T11:30:00.000Z'),
        bookedCount: 4,
        maxStudents: 8,
        status: 'SCHEDULED',
        location: 'Room A',
        course: { id: 2, name: 'Yoga', type: 'GROUP', coverImage: null },
        coach: { id: 3, name: 'Coach B', avatar: null },
        resource: { id: 5, name: 'Room A', type: 'ROOM', capacity: 12 },
      },
    ];

    prisma.courseSchedule.findMany.mockResolvedValueOnce(schedules);
    prisma.booking.groupBy.mockResolvedValueOnce([{ scheduleId: 1, _count: { scheduleId: 1 } }]);

    const timeline = await service.getScheduleTimeline(1, {
      view: 'day',
      date: '2099-04-06',
    });

    expect(timeline.summary).toEqual(
      expect.objectContaining({
        totalSchedules: 2,
        fullSchedules: 1,
        waitlistSchedules: 1,
        conflictSchedules: 2,
      }),
    );
    expect(timeline.groups[0].schedules[0]).toEqual(
      expect.objectContaining({
        id: 1,
        hasConflict: true,
      }),
    );

    prisma.courseSchedule.findMany.mockResolvedValueOnce(schedules);
    const conflicts = await service.getScheduleConflicts(1, {
      startDate: '2099-04-06',
      endDate: '2099-04-06',
      page: 1,
      pageSize: 10,
      type: 'RESOURCE',
    });

    expect(conflicts.summary).toEqual(
      expect.objectContaining({
        resourceConflicts: 1,
      }),
    );
    expect(conflicts.list).toHaveLength(1);
    expect(conflicts.list[0]).toEqual(
      expect.objectContaining({
        type: 'RESOURCE',
        resourceId: 5,
      }),
    );
  });
});
