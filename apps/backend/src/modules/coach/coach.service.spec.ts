import { CoachService } from './coach.service';

describe('CoachService', () => {
  const prisma = {
    store: { findFirst: jest.fn() },
    coach: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    course: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    cardTemplate: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    courseSchedule: {
      count: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
    },
    coachScheduleChangeRequest: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    booking: {
      findMany: jest.fn(),
      groupBy: jest.fn(),
      count: jest.fn(),
    },
    user: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
    memberCard: {
      findMany: jest.fn(),
    },
    studentFollowUp: {
      findMany: jest.fn(),
    },
    coachEarning: {
      aggregate: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
    coachCardSaleLink: {
      count: jest.fn(),
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    withdrawRecord: {
      aggregate: jest.fn(),
      create: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  } as any;

  const schedulePolicyService = {
    assertScheduleAllowed: jest.fn(),
  } as any;

  const courseService = {
    rescheduleSchedule: jest.fn(),
    suspendSchedule: jest.fn(),
    substituteSchedule: jest.fn(),
  } as any;

  const uploadService = {
    createResponseSignedUrl: jest.fn((value?: string | null) => value || ''),
  } as any;

  let service: CoachService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new CoachService(prisma, schedulePolicyService, courseService, uploadService);
    prisma.coach.findFirst.mockResolvedValue({
      id: 2,
      tenantId: 1,
      userId: 7,
      status: 1,
    });
    prisma.coach.findMany.mockResolvedValue([{ id: 2 }]);
    prisma.course.findFirst.mockResolvedValue({
      id: 3,
      tenantId: 1,
      status: 1,
      coachId: 2,
      maxStudents: 10,
    });
    prisma.course.findMany.mockResolvedValue([]);
    prisma.cardTemplate.findFirst.mockResolvedValue({
      id: 9,
      tenantId: 1,
      status: 1,
    });
    prisma.cardTemplate.findMany.mockResolvedValue([
      {
        id: 9,
        name: '月卡',
        type: 'DURATION',
        price: 299,
        originalPrice: null,
        times: null,
        days: 30,
        description: '月度会员',
      },
    ]);
    prisma.courseSchedule.count.mockResolvedValue(0);
    prisma.courseSchedule.create.mockResolvedValue({ id: 200 });
    prisma.courseSchedule.findFirst.mockResolvedValue({ id: 20, tenantId: 1, coachId: 2 });
    prisma.coachScheduleChangeRequest.findFirst.mockResolvedValue(null);
    prisma.coachScheduleChangeRequest.create.mockResolvedValue({ id: 300, status: 'PENDING' });
    prisma.coachScheduleChangeRequest.update.mockResolvedValue({ id: 300, status: 'APPROVED' });
    prisma.coachScheduleChangeRequest.findMany.mockResolvedValue([]);
    prisma.coachScheduleChangeRequest.count.mockResolvedValue(0);
    prisma.booking.findMany.mockResolvedValue([]);
    prisma.booking.groupBy.mockResolvedValue([]);
    prisma.booking.count.mockResolvedValue(1);
    prisma.user.findMany.mockResolvedValue([]);
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.memberCard.findMany.mockResolvedValue([]);
    prisma.studentFollowUp.findMany.mockResolvedValue([]);
    prisma.coachEarning.aggregate.mockResolvedValue({ _sum: { amount: 0 }, _count: { id: 0 } });
    prisma.coachEarning.findMany.mockResolvedValue([]);
    prisma.coachEarning.update.mockResolvedValue({});
    prisma.coachEarning.create.mockResolvedValue({});
    prisma.coachCardSaleLink.count.mockResolvedValue(0);
    prisma.coachCardSaleLink.create.mockResolvedValue({
      id: 30,
      tenantId: 1,
      coachId: 2,
      templateId: 9,
      code: 'CSUNIT',
      status: 1,
      expiresAt: new Date('2099-01-01T00:00:00.000Z'),
      clickCount: 0,
      orderCount: 0,
      dealAmount: 0,
      createdAt: new Date('2026-05-24T10:00:00.000Z'),
    });
    prisma.coachCardSaleLink.findMany.mockResolvedValue([]);
    prisma.coachCardSaleLink.findFirst.mockResolvedValue({
      id: 30,
      tenantId: 1,
      coachId: 2,
      templateId: 9,
      code: 'CSUNIT',
      status: 1,
      expiresAt: new Date('2099-01-01T00:00:00.000Z'),
      clickCount: 1,
      orderCount: 0,
      dealAmount: 0,
      createdAt: new Date('2026-05-24T10:00:00.000Z'),
    });
    prisma.coachCardSaleLink.update.mockResolvedValue({
      id: 30,
      tenantId: 1,
      coachId: 2,
      templateId: 9,
      code: 'CSUNIT',
      status: 0,
      expiresAt: new Date('2099-01-01T00:00:00.000Z'),
      clickCount: 1,
      orderCount: 0,
      dealAmount: 0,
      createdAt: new Date('2026-05-24T10:00:00.000Z'),
    });
    prisma.withdrawRecord.aggregate.mockResolvedValue({ _sum: { amount: 0 } });
    prisma.withdrawRecord.create.mockResolvedValue({ id: 400, status: 0 });
    prisma.withdrawRecord.findMany.mockResolvedValue([]);
    prisma.withdrawRecord.count.mockResolvedValue(0);
    prisma.withdrawRecord.findFirst.mockResolvedValue(null);
    prisma.withdrawRecord.update.mockResolvedValue({ id: 400, status: 2 });
    prisma.$transaction.mockImplementation(async (callback: any) => callback(prisma));
    schedulePolicyService.assertScheduleAllowed.mockResolvedValue(undefined);
  });

  it('checks schedule policy before coach creates schedule', async () => {
    await service.createMySchedule(1, 7, {
      courseId: 3,
      startTime: '2099-04-06T10:00:00',
      endTime: '2099-04-06T11:00:00',
      location: 'A',
      maxStudents: 6,
    });

    expect(schedulePolicyService.assertScheduleAllowed).toHaveBeenCalledWith(
      1,
      2,
      new Date('2099-04-06T10:00:00'),
      new Date('2099-04-06T11:00:00'),
    );
  });

  it('returns sellable card templates with estimated commission', async () => {
    prisma.coach.findFirst.mockResolvedValueOnce({
      id: 2,
      tenantId: 1,
      userId: 7,
      status: 1,
      commissionRate: 0.3,
    });

    const result = await service.getMyCardTemplates(1, 7);

    expect(prisma.cardTemplate.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenantId: 1, status: 1 },
      }),
    );
    expect(result[0]).toEqual(expect.objectContaining({
      id: 9,
      price: 299,
      estimatedCommission: 89.7,
    }));
  });

  it('uses card-template commission config for sellable card template estimate', async () => {
    prisma.coach.findFirst.mockResolvedValueOnce({
      id: 2,
      tenantId: 1,
      userId: 7,
      status: 1,
      commissionRate: 0.3,
    });
    prisma.cardTemplate.findMany.mockResolvedValueOnce([
      {
        id: 9,
        name: 'Rate card',
        type: 'DURATION',
        price: 299,
        originalPrice: null,
        times: null,
        days: 30,
        description: '',
        commissionMode: 'RATE',
        commissionRate: 0.1,
        commissionAmount: null,
      },
      {
        id: 10,
        name: 'Fixed card',
        type: 'TIMES',
        price: 500,
        originalPrice: null,
        times: 5,
        days: null,
        description: '',
        commissionMode: 'FIXED',
        commissionRate: null,
        commissionAmount: 55,
      },
      {
        id: 11,
        name: 'No commission card',
        type: 'TIMES',
        price: 800,
        originalPrice: null,
        times: 8,
        days: null,
        description: '',
        commissionMode: 'NONE',
        commissionRate: null,
        commissionAmount: null,
      },
    ]);

    const result = await service.getMyCardTemplates(1, 7);

    expect(result.map((item: any) => item.estimatedCommission)).toEqual([29.9, 55, 0]);
  });

  it('creates coach card sale link after template validation', async () => {
    const result = await service.createMyCardSaleLink(1, 7, { templateId: 9, validDays: 7 });

    expect(prisma.cardTemplate.findFirst).toHaveBeenCalledWith({
      where: { id: 9, tenantId: 1, status: 1 },
      select: { id: true },
    });
    expect(prisma.coachCardSaleLink.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId: 1,
          coachId: 2,
          templateId: 9,
          status: 1,
        }),
      }),
    );
    expect(result).toEqual(expect.objectContaining({
      id: 30,
      saleCode: 'CSUNIT',
      path: expect.stringContaining('saleCode=CSUNIT'),
    }));
  });

  it('disables own coach card sale link', async () => {
    const result = await service.disableMyCardSaleLink(1, 7, 30);

    expect(prisma.coachCardSaleLink.findFirst).toHaveBeenCalledWith({
      where: { id: 30, tenantId: 1, coachId: 2 },
    });
    expect(prisma.coachCardSaleLink.update).toHaveBeenCalledWith({
      where: { id: 30 },
      data: { status: 0 },
    });
    expect(result.status).toBe(0);
  });

  it('delegates substitute schedule to course service after ownership check', async () => {
    const ownedSchedule = { id: 20, tenantId: 1, coachId: 2 };
    prisma.courseSchedule.findFirst = jest
      .fn()
      .mockResolvedValueOnce(ownedSchedule);
    courseService.substituteSchedule.mockResolvedValue({
      scope: 'single',
      affected: 1,
    });

    const result = await service.substituteMySchedule(1, 7, 20, {
      coachId: 9,
      applyScope: 'future',
      reason: 'leave',
    });

    expect(courseService.substituteSchedule).toHaveBeenCalledWith(
      1,
      20,
      {
        coachId: 9,
        applyScope: 'future',
        reason: 'leave',
      },
      { role: 'COACH', id: 7 },
    );
    expect(result).toEqual({
      scope: 'single',
      affected: 1,
    });
  });

  it('creates a pending coach schedule change request', async () => {
    const result = await service.createScheduleChangeRequest(1, 7, {
      actionType: 'SUBSTITUTE',
      scheduleId: 20,
      coachId: 9,
      applyScope: 'future',
      reason: 'leave',
    });

    expect(prisma.coachScheduleChangeRequest.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId: 1,
          coachId: 2,
          scheduleId: 20,
          actionType: 'SUBSTITUTE',
          applyScope: 'future',
        }),
      }),
    );
    expect(result).toEqual({ id: 300, status: 'PENDING' });
  });

  it('approves a pending coach schedule change request by executing course service', async () => {
    prisma.coachScheduleChangeRequest.findFirst.mockResolvedValueOnce({
      id: 300,
      tenantId: 1,
      coachId: 2,
      scheduleId: 20,
      actionType: 'RESCHEDULE',
      applyScope: 'single',
      payloadJson: JSON.stringify({
        startTime: '2099-04-06T12:00:00',
        endTime: '2099-04-06T13:00:00',
        location: 'B',
      }),
      reason: 'adjust',
      status: 'PENDING',
    });
    courseService.rescheduleSchedule.mockResolvedValue({ scope: 'single', affected: 1 });

    const result = await service.auditScheduleChangeRequest(1, 300, 99, {
      status: 'APPROVED',
      auditRemark: 'ok',
    });

    expect(courseService.rescheduleSchedule).toHaveBeenCalledWith(
      1,
      20,
      expect.objectContaining({
        startTime: '2099-04-06T12:00:00',
        endTime: '2099-04-06T13:00:00',
        applyScope: 'single',
      }),
      { role: 'OWNER', id: 99 },
    );
    expect(prisma.coachScheduleChangeRequest.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 300 },
        data: expect.objectContaining({
          status: 'APPROVED',
          auditedBy: 99,
        }),
      }),
    );
    expect(result).toEqual({ id: 300, status: 'APPROVED' });
  });

  it('does not approve a schedule change request when course update fails', async () => {
    prisma.coachScheduleChangeRequest.findFirst.mockResolvedValueOnce({
      id: 300,
      tenantId: 1,
      coachId: 2,
      scheduleId: 20,
      actionType: 'SUBSTITUTE',
      applyScope: 'single',
      payloadJson: JSON.stringify({ coachId: 9 }),
      reason: 'leave',
      status: 'PENDING',
    });
    courseService.substituteSchedule.mockRejectedValueOnce(new Error('该时间段的教练或场地资源已冲突'));

    await expect(
      service.auditScheduleChangeRequest(1, 300, 99, {
        status: 'APPROVED',
        auditRemark: 'ok',
      }),
    ).rejects.toThrow('该时间段的教练或场地资源已冲突');

    expect(prisma.coachScheduleChangeRequest.update).not.toHaveBeenCalled();
  });

  it('signs avatars in coach owned student list responses', async () => {
    prisma.booking.findMany.mockResolvedValue([
      { userId: 11, createdAt: new Date('2026-01-02T10:00:00') },
    ]);
    prisma.user.findMany.mockResolvedValue([
      { id: 11, nickname: 'Alice', avatar: '/uploads/avatar/a.jpg', phone: '13800000001' },
    ]);
    uploadService.createResponseSignedUrl.mockImplementation((value?: string | null) =>
      value ? `signed:${value}` : '',
    );

    const result = await service.getMyStudents(1, 7, { page: 1, pageSize: 20 });

    expect(result.list[0].avatar).toBe('signed:/uploads/avatar/a.jpg');
    expect(uploadService.createResponseSignedUrl).toHaveBeenCalledWith('/uploads/avatar/a.jpg');
  });

  it('signs avatar in coach owned student detail responses', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 11,
      nickname: 'Alice',
      avatar: '/uploads/avatar/a.jpg',
      phone: '13800000001',
    });
    prisma.booking.findMany.mockResolvedValue([]);
    prisma.studentFollowUp.findMany.mockResolvedValue([]);
    prisma.booking.count.mockResolvedValue(3);
    uploadService.createResponseSignedUrl.mockImplementation((value?: string | null) =>
      value ? `signed:${value}` : '',
    );

    const result = await service.getMyStudentDetail(1, 7, 11);

    expect(result.avatar).toBe('signed:/uploads/avatar/a.jpg');
    expect(uploadService.createResponseSignedUrl).toHaveBeenCalledWith('/uploads/avatar/a.jpg');
  });

  it('returns signed and raw avatars for coach own profile', async () => {
    prisma.coach.findFirst.mockResolvedValueOnce({
      id: 2,
      name: 'Coach A',
      avatar: '/uploads/avatar/coach.jpg',
      specialty: 'Yoga',
      introduction: 'Intro',
      profileStatus: 2,
    });
    uploadService.createResponseSignedUrl.mockImplementation((value?: string | null) =>
      value ? `signed:${value}` : '',
    );

    const result = await service.getMyProfile(1, 7);

    expect(result.avatar).toBe('signed:/uploads/avatar/coach.jpg');
    expect(result.avatarRaw).toBe('/uploads/avatar/coach.jpg');
  });

  it('rejects withdraw requests above settled balance minus pending withdraws', async () => {
    prisma.coachEarning.aggregate.mockResolvedValueOnce({
      _sum: { amount: 100 },
      _count: { id: 2 },
    });
    prisma.withdrawRecord.aggregate.mockResolvedValueOnce({
      _sum: { amount: 40 },
    });

    await expect(
      service.createWithdraw(1, 7, {
        amount: 70,
        accountType: 'wechat',
        accountName: '微信零钱',
      }),
    ).rejects.toThrow('提现金额不能超过可提现余额');

    expect(prisma.withdrawRecord.create).not.toHaveBeenCalled();
  });

  it('marks settled earnings as withdrawn when owner completes withdraw', async () => {
    prisma.withdrawRecord.findFirst.mockResolvedValueOnce({
      id: 500,
      coachId: 2,
      amount: 75,
      status: 1,
    });
    prisma.coachEarning.findMany.mockResolvedValueOnce([
      {
        id: 10,
        coachId: 2,
        bookingId: null,
        memberCardId: 99,
        amount: 40,
        type: 'card_sale',
        description: '开卡销售佣金',
        status: 1,
        settledAt: new Date('2026-05-24T10:00:00.000Z'),
        createdAt: new Date('2026-05-24T10:00:00.000Z'),
      },
      {
        id: 11,
        coachId: 2,
        bookingId: null,
        memberCardId: 100,
        amount: 50,
        type: 'card_sale',
        description: '开卡销售佣金',
        status: 1,
        settledAt: new Date('2026-05-24T11:00:00.000Z'),
        createdAt: new Date('2026-05-24T11:00:00.000Z'),
      },
    ]);

    await service.processWithdraw(1, 500, { status: 2, remark: '已打款' }, 99);

    expect(prisma.coachEarning.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 10 },
        data: { status: 2 },
      }),
    );
    expect(prisma.coachEarning.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 11 },
        data: expect.objectContaining({ status: 2 }),
      }),
    );
    expect(prisma.coachEarning.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          coachId: 2,
          memberCardId: 100,
          type: 'card_sale',
          status: 1,
        }),
      }),
    );
    expect(prisma.withdrawRecord.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 500 },
        data: expect.objectContaining({
          status: 2,
          processedBy: 99,
        }),
      }),
    );
  });
});
