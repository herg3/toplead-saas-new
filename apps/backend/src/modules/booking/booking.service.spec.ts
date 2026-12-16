import { BadRequestException } from '@nestjs/common';
import { BookingService } from './booking.service';

describe('BookingService', () => {
  const tx = {
    booking: {
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    courseSchedule: {
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      update: jest.fn(),
    },
    memberCard: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    courseEntitlement: {
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      update: jest.fn(),
    },
  };

  const prisma = {
    booking: {
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    courseSchedule: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    memberCard: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    courseEntitlement: {
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  } as any;

  const settingsService = {
    getBookingRules: jest.fn(),
  } as any;

  const scheduleNotificationService = {
    createForWaitlistPromoted: jest.fn(),
  } as any;

  const trainingRecordService = {
    upsertFromBooking: jest.fn(),
  } as any;

  const couponService = {
    safeAwardPointsByEvent: jest.fn(),
  } as any;

  let service: BookingService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new BookingService(prisma, settingsService, scheduleNotificationService, trainingRecordService, couponService);
    prisma.courseSchedule.findFirst.mockResolvedValue({
      id: 10,
      tenantId: 1,
      courseId: 1,
      startTime: new Date('2099-04-06T12:00:00'),
      endTime: new Date('2099-04-06T13:00:00'),
      status: 'SCHEDULED',
      maxStudents: 10,
      bookedCount: 0,
      course: {},
    });
    prisma.booking.findFirst.mockResolvedValue(null);
    prisma.booking.count.mockResolvedValue(0);
    tx.booking.findMany.mockResolvedValue([]);
    tx.booking.count.mockResolvedValue(0);
    tx.booking.create.mockResolvedValue({ id: 99, status: 'CONFIRMED' });
    tx.booking.update.mockResolvedValue(undefined);
    tx.courseSchedule.findFirst.mockResolvedValue({
      id: 10,
      status: 'SCHEDULED',
      maxStudents: 10,
      bookedCount: 9,
    });
    tx.courseSchedule.updateMany.mockResolvedValue({ count: 1 });
    tx.courseSchedule.update.mockResolvedValue(undefined);
    tx.memberCard.findFirst.mockResolvedValue(null);
    tx.memberCard.update.mockResolvedValue(undefined);
    tx.courseEntitlement.findFirst.mockResolvedValue(null);
    tx.courseEntitlement.updateMany.mockResolvedValue({ count: 1 });
    tx.courseEntitlement.update.mockResolvedValue(undefined);
    prisma.courseEntitlement.findFirst.mockResolvedValue(null);
    prisma.courseEntitlement.updateMany.mockResolvedValue({ count: 1 });
    prisma.courseEntitlement.update.mockResolvedValue(undefined);
    scheduleNotificationService.createForWaitlistPromoted.mockResolvedValue(undefined);
    trainingRecordService.upsertFromBooking.mockResolvedValue(undefined);
    couponService.safeAwardPointsByEvent.mockResolvedValue({ status: 'awarded' });
    prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('rejects booking before booking window opens', async () => {
    settingsService.getBookingRules.mockResolvedValue({
      advanceBookingHours: 24,
      latestBookingHours: 0,
      dailyBookingLimit: 0,
      weeklyBookingLimit: 0,
    });
    prisma.courseSchedule.findFirst.mockResolvedValue({
      id: 10,
      tenantId: 1,
      courseId: 1,
      startTime: new Date(Date.now() + 48 * 60 * 60 * 1000),
      endTime: new Date(Date.now() + 49 * 60 * 60 * 1000),
      status: 'SCHEDULED',
      maxStudents: 10,
      bookedCount: 0,
      course: {},
    });

    await expect(service.create(1, 7, { scheduleId: 10 })).rejects.toThrow(
      new BadRequestException('未到可预约时间，请在开课前24小时内预约'),
    );
  });

  it('rejects booking after booking deadline', async () => {
    settingsService.getBookingRules.mockResolvedValue({
      advanceBookingHours: 0,
      latestBookingHours: 2,
      dailyBookingLimit: 0,
      weeklyBookingLimit: 0,
    });
    prisma.courseSchedule.findFirst.mockResolvedValue({
      id: 10,
      tenantId: 1,
      courseId: 1,
      startTime: new Date(Date.now() + 60 * 60 * 1000),
      endTime: new Date(Date.now() + 2 * 60 * 60 * 1000),
      status: 'SCHEDULED',
      maxStudents: 10,
      bookedCount: 0,
      course: {},
    });

    await expect(service.create(1, 7, { scheduleId: 10 })).rejects.toThrow(
      new BadRequestException('当前课程已过预约截止时间，请至少提前2小时预约'),
    );
  });

  it('rejects booking when daily limit is reached', async () => {
    settingsService.getBookingRules.mockResolvedValue({
      advanceBookingHours: 0,
      latestBookingHours: 0,
      dailyBookingLimit: 1,
      weeklyBookingLimit: 0,
    });
    prisma.booking.count.mockResolvedValue(1);

    await expect(service.create(1, 7, { scheduleId: 10 })).rejects.toThrow(
      new BadRequestException('已达到单日预约上限（1节）'),
    );
  });

  it('rejects booking when weekly limit is reached', async () => {
    settingsService.getBookingRules.mockResolvedValue({
      advanceBookingHours: 0,
      latestBookingHours: 0,
      dailyBookingLimit: 0,
      weeklyBookingLimit: 2,
    });
    prisma.booking.count.mockResolvedValue(2);

    await expect(service.create(1, 7, { scheduleId: 10 })).rejects.toThrow(
      new BadRequestException('已达到单周预约上限（2节）'),
    );
  });

  it('rejects booking when monthly no-show limit is reached', async () => {
    settingsService.getBookingRules.mockResolvedValue({
      advanceBookingHours: 0,
      latestBookingHours: 0,
      dailyBookingLimit: 0,
      weeklyBookingLimit: 0,
      enablePenalty: true,
      monthlyNoShowLimit: 2,
    });
    prisma.booking.count.mockResolvedValueOnce(2);

    await expect(service.create(1, 7, { scheduleId: 10 })).rejects.toThrow(
      new BadRequestException('本月爽约已达上限（2次），当前不可继续预约'),
    );
  });

  it('rejects user cancel when store disallows cancellation', async () => {
    settingsService.getBookingRules.mockResolvedValue({
      allowCancel: false,
      cancelDeadlineHours: 0,
      dailyCancelLimit: 0,
    });
    prisma.booking.findFirst.mockResolvedValue({
      id: 20,
      tenantId: 1,
      userId: 7,
      status: 'CONFIRMED',
      scheduleId: 10,
      schedule: {
        startTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
      memberCard: null,
      memberCardId: null,
    });

    await expect(
      service.cancel(1, 20, 7, { reason: 'test' }, false),
    ).rejects.toThrow(
      new BadRequestException('当前门店暂不允许用户自行取消预约'),
    );
  });

  it('rejects user cancel after cancel deadline', async () => {
    settingsService.getBookingRules.mockResolvedValue({
      allowCancel: true,
      cancelDeadlineHours: 4,
      dailyCancelLimit: 0,
    });
    prisma.booking.findFirst.mockResolvedValue({
      id: 20,
      tenantId: 1,
      userId: 7,
      status: 'CONFIRMED',
      scheduleId: 10,
      schedule: {
        startTime: new Date(Date.now() + 60 * 60 * 1000),
      },
      memberCard: null,
      memberCardId: null,
    });

    await expect(
      service.cancel(1, 20, 7, { reason: 'test' }, false),
    ).rejects.toThrow(
      new BadRequestException('开课前4小时内不可取消预约'),
    );
  });

  it('rejects user cancel when daily cancel limit is reached', async () => {
    settingsService.getBookingRules.mockResolvedValue({
      allowCancel: true,
      cancelDeadlineHours: 0,
      dailyCancelLimit: 1,
    });
    prisma.booking.findFirst.mockResolvedValue({
      id: 20,
      tenantId: 1,
      userId: 7,
      status: 'CONFIRMED',
      scheduleId: 10,
      schedule: {
        startTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
      memberCard: null,
      memberCardId: null,
    });
    prisma.booking.count.mockResolvedValueOnce(1);

    await expect(
      service.cancel(1, 20, 7, { reason: 'test' }, false),
    ).rejects.toThrow(
      new BadRequestException('已达到单日取消上限（1次）'),
    );
  });

  it('creates confirmed booking only after atomic capacity guard succeeds', async () => {
    settingsService.getBookingRules.mockResolvedValue({
      advanceBookingHours: 0,
      latestBookingHours: 0,
      dailyBookingLimit: 0,
      weeklyBookingLimit: 0,
    });
    prisma.booking.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 99, tenantId: 1, status: 'CONFIRMED' });

    const result = await service.create(1, 7, { scheduleId: 10 });

    expect(tx.courseSchedule.updateMany).toHaveBeenCalledWith({
      where: {
        id: 10,
        tenantId: 1,
        status: 'SCHEDULED',
        bookedCount: { lt: 10 },
      },
      data: { bookedCount: { increment: 1 } },
    });
    expect(tx.booking.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'CONFIRMED',
          verifyCode: expect.any(String),
        }),
      }),
    );
    expect(result).toEqual(expect.objectContaining({ status: 'CONFIRMED' }));
  });

  it('creates waitlist booking when schedule is full', async () => {
    settingsService.getBookingRules.mockResolvedValue({
      advanceBookingHours: 0,
      latestBookingHours: 0,
      dailyBookingLimit: 0,
      weeklyBookingLimit: 0,
    });
    prisma.courseSchedule.findFirst.mockResolvedValue({
      id: 10,
      tenantId: 1,
      courseId: 1,
      startTime: new Date('2099-04-06T12:00:00'),
      endTime: new Date('2099-04-06T13:00:00'),
      status: 'SCHEDULED',
      maxStudents: 10,
      bookedCount: 10,
      course: {},
    });
    tx.courseSchedule.updateMany.mockResolvedValueOnce({ count: 0 });
    tx.booking.create.mockResolvedValueOnce({ id: 101, status: 'WAITLIST' });
    prisma.booking.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 101, tenantId: 1, status: 'WAITLIST' });

    const result = await service.create(1, 7, { scheduleId: 10 });

    expect(tx.courseSchedule.updateMany).toHaveBeenCalledWith({
      where: {
        id: 10,
        tenantId: 1,
        status: 'SCHEDULED',
        bookedCount: { lt: 10 },
      },
      data: { bookedCount: { increment: 1 } },
    });
    expect(tx.booking.count).toHaveBeenCalledWith({
      where: {
        scheduleId: 10,
        status: 'WAITLIST',
      },
    });
    expect(tx.booking.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'WAITLIST',
          waitlistOrder: 1,
        }),
      }),
    );
    expect(result).toEqual(expect.objectContaining({ status: 'WAITLIST' }));
  });

  it('creates booking with course entitlement and consumes one use', async () => {
    settingsService.getBookingRules.mockResolvedValue({
      advanceBookingHours: 0,
      latestBookingHours: 0,
      dailyBookingLimit: 0,
      weeklyBookingLimit: 0,
    });
    prisma.courseEntitlement.findFirst.mockResolvedValueOnce({
      id: 301,
      tenantId: 1,
      userId: 7,
      courseId: 1,
      remainingUses: 1,
      status: 'ACTIVE',
    });
    tx.courseEntitlement.findFirst.mockResolvedValueOnce({
      id: 301,
      tenantId: 1,
      userId: 7,
      courseId: 1,
      remainingUses: 1,
      status: 'ACTIVE',
    });
    prisma.booking.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 99, tenantId: 1, status: 'CONFIRMED' });

    await service.create(1, 7, { scheduleId: 10, courseEntitlementId: 301 });

    expect(tx.booking.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          courseEntitlementId: 301,
          memberCardId: undefined,
          status: 'CONFIRMED',
        }),
      }),
    );
    expect(tx.courseEntitlement.updateMany).toHaveBeenCalledWith({
      where: {
        id: 301,
        status: 'ACTIVE',
        remainingUses: 1,
      },
      data: {
        remainingUses: { decrement: 1 },
        status: 'USED',
      },
    });
    expect(tx.memberCard.update).not.toHaveBeenCalled();
  });

  it('rejects booking when card and course entitlement are both submitted', async () => {
    settingsService.getBookingRules.mockResolvedValue({
      advanceBookingHours: 0,
      latestBookingHours: 0,
      dailyBookingLimit: 0,
      weeklyBookingLimit: 0,
    });

    await expect(
      service.create(1, 7, { scheduleId: 10, memberCardId: 11, courseEntitlementId: 301 }),
    ).rejects.toThrow(new BadRequestException('会员卡和课程权益不能同时使用'));
  });

  it('promotes first waitlist booking after confirmed booking is cancelled', async () => {
    settingsService.getBookingRules.mockResolvedValue({
      allowCancel: true,
      cancelDeadlineHours: 0,
      dailyCancelLimit: 0,
    });
    prisma.booking.findFirst.mockResolvedValue({
      id: 20,
      tenantId: 1,
      userId: 7,
      status: 'CONFIRMED',
      scheduleId: 10,
      schedule: {
        startTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
      memberCard: null,
      memberCardId: null,
    });
    tx.courseSchedule.findFirst.mockResolvedValue({
      id: 10,
      status: 'SCHEDULED',
      maxStudents: 10,
      bookedCount: 9,
    });
    tx.booking.findMany.mockResolvedValue([
      {
        id: 201,
        tenantId: 1,
        userId: 8,
        scheduleId: 10,
        status: 'WAITLIST',
        waitlistOrder: 1,
        createdAt: new Date('2099-04-05T10:00:00'),
        memberCardId: null,
      },
    ]);

    await service.cancel(1, 20, 7, { reason: 'test' }, false);

    expect(tx.booking.update).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: { id: 20 },
        data: expect.objectContaining({
          status: 'CANCELLED',
        }),
      }),
    );
    expect(tx.booking.update).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: { id: 201 },
        data: expect.objectContaining({
          status: 'CONFIRMED',
          waitlistOrder: null,
        }),
      }),
    );
    expect(tx.courseSchedule.update).toHaveBeenNthCalledWith(1, {
      where: { id: 10 },
      data: { bookedCount: { decrement: 1 } },
    });
    expect(tx.courseSchedule.update).toHaveBeenNthCalledWith(2, {
      where: { id: 10 },
      data: { bookedCount: { increment: 1 } },
    });
    expect(scheduleNotificationService.createForWaitlistPromoted).toHaveBeenCalledWith(
      tx,
      {
        tenantId: 1,
        scheduleId: 10,
        bookingId: 201,
        userId: 8,
      },
    );
  });

  it('restores course entitlement when confirmed booking is cancelled', async () => {
    settingsService.getBookingRules.mockResolvedValue({
      allowCancel: true,
      cancelDeadlineHours: 0,
      dailyCancelLimit: 0,
    });
    prisma.booking.findFirst.mockResolvedValue({
      id: 20,
      tenantId: 1,
      userId: 7,
      status: 'CONFIRMED',
      scheduleId: 10,
      courseEntitlementId: 301,
      schedule: {
        startTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
      memberCard: null,
      memberCardId: null,
      courseEntitlement: {
        id: 301,
        remainingUses: 0,
        status: 'USED',
      },
    });

    await service.cancel(1, 20, 7, { reason: 'test' }, false);

    expect(tx.courseEntitlement.update).toHaveBeenCalledWith({
      where: { id: 301 },
      data: {
        remainingUses: { increment: 1 },
        status: 'ACTIVE',
      },
    });
  });

  it('applies no-show penalty to times card', async () => {
    settingsService.getBookingRules.mockResolvedValue({
      enablePenalty: true,
      penaltyAmount: 2,
    });
    prisma.booking.findFirst.mockResolvedValue({
      id: 30,
      tenantId: 1,
      userId: 7,
      status: 'CONFIRMED',
      memberCard: {
        id: 11,
        remainingTimes: 5,
        status: 1,
        template: {
          type: 'TIMES',
        },
      },
    });

    const txBookingUpdate = jest.fn().mockResolvedValue({ id: 30, status: 'NO_SHOW' });
    const txMemberCardUpdate = jest.fn().mockResolvedValue(undefined);
    prisma.$transaction.mockImplementation(async (callback: any) =>
      callback({
        booking: { update: txBookingUpdate },
        memberCard: { update: txMemberCardUpdate },
      }),
    );

    const result = await service.markNoShow(1, 30);

    expect(txBookingUpdate).toHaveBeenCalledWith({
      where: { id: 30 },
      data: { status: 'NO_SHOW' },
    });
    expect(txMemberCardUpdate).toHaveBeenCalledWith({
      where: { id: 11 },
      data: {
        remainingTimes: 3,
        status: 1,
      },
    });
    expect(result).toEqual(
      expect.objectContaining({
        penaltyApplied: 2,
      }),
    );
  });

  it('rejects verify before check-in window opens', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2099-04-06T11:20:00'));
    settingsService.getBookingRules.mockResolvedValue({
      checkInAdvanceMinutes: 30,
      lateCheckInGraceMinutes: 30,
    });
    prisma.booking.findFirst.mockResolvedValue({
      id: 40,
      tenantId: 1,
      bookingNo: 'B1',
      verifyCode: 'VERIFY1',
      status: 'CONFIRMED',
      schedule: {
        startTime: new Date('2099-04-06T12:00:00'),
      },
      user: {
        id: 7,
        nickname: 'member',
        phone: '13800000000',
      },
    });

    await expect(
      service.verify(1, { verifyCode: 'VERIFY1' }, 99),
    ).rejects.toThrow(new BadRequestException('当前未到可签到时间'));
  });

  it('rejects verify after late check-in grace period', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2099-04-06T12:31:00'));
    settingsService.getBookingRules.mockResolvedValue({
      checkInAdvanceMinutes: 30,
      lateCheckInGraceMinutes: 30,
    });
    prisma.booking.findFirst.mockResolvedValue({
      id: 41,
      tenantId: 1,
      bookingNo: 'B2',
      verifyCode: 'VERIFY2',
      status: 'CONFIRMED',
      schedule: {
        startTime: new Date('2099-04-06T12:00:00'),
      },
      user: {
        id: 7,
        nickname: 'member',
        phone: '13800000000',
      },
    });

    await expect(
      service.verify(1, { verifyCode: 'VERIFY2' }, 99),
    ).rejects.toThrow(new BadRequestException('已超过迟到签到时限'));
  });

  it('verifies booking within configured check-in window', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2099-04-06T11:45:00'));
    settingsService.getBookingRules.mockResolvedValue({
      checkInAdvanceMinutes: 30,
      lateCheckInGraceMinutes: 15,
    });
    prisma.booking.findFirst.mockResolvedValue({
      id: 42,
      tenantId: 1,
      bookingNo: 'B3',
      verifyCode: 'VERIFY3',
      status: 'CONFIRMED',
      schedule: {
        startTime: new Date('2099-04-06T12:00:00'),
      },
      user: {
        id: 7,
        nickname: 'member',
        phone: '13800000000',
      },
    });
    tx.booking.update.mockResolvedValue(undefined);

    const result = await service.verify(1, { verifyCode: 'VERIFY3' }, 99);

    expect(tx.booking.update).toHaveBeenCalledWith({
      where: { id: 42 },
      data: expect.objectContaining({
        status: 'CHECKED_IN',
        verifiedBy: 99,
      }),
    });
    expect(trainingRecordService.upsertFromBooking).toHaveBeenCalledWith(1, 42, tx);
    expect(result).toEqual(
      expect.objectContaining({
        success: true,
        booking: expect.objectContaining({
          id: 42,
          bookingNo: 'B3',
        }),
      }),
    );
  });

  it('generates training record when checked-in booking is completed', async () => {
    prisma.booking.findFirst.mockResolvedValue({
      id: 50,
      tenantId: 1,
      status: 'CHECKED_IN',
    });
    tx.booking.update.mockResolvedValue({ id: 50, status: 'COMPLETED' });

    const result = await service.markComplete(1, 50);

    expect(tx.booking.update).toHaveBeenCalledWith({
      where: { id: 50 },
      data: { status: 'COMPLETED' },
    });
    expect(trainingRecordService.upsertFromBooking).toHaveBeenCalledWith(1, 50, tx);
    expect(result).toEqual({ id: 50, status: 'COMPLETED' });
  });
});
