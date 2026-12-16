import { BadRequestException } from '@nestjs/common';
import { ActivityService } from './activity.service';

describe('ActivityService', () => {
  const prisma = {
    tenant: {
      findFirst: jest.fn(),
    },
    activity: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    activityRegistration: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    memberCard: {
      count: jest.fn(),
    },
    booking: {
      count: jest.fn(),
    },
    $transaction: jest.fn((callback: any) => callback(prisma)),
  } as any;

  const uploadService = {
    createResponseSignedUrl: jest.fn((value?: string | null) => (value ? `signed:${value}` : '')),
  } as any;

  const publicCacheService = {
    getActivityList: jest.fn((_tenantId: number, loader: () => Promise<any>) => loader()),
    getActivityDetail: jest.fn((_tenantId: number, _id: number, loader: () => Promise<any>) => loader()),
    invalidateActivityPublic: jest.fn(),
  } as any;

  const couponService = {
    safeAwardPointsByEvent: jest.fn(),
  } as any;

  const activeActivity = {
    id: 10,
    tenantId: 1,
    title: '活动',
    coverImage: '/uploads/activity/a.jpg',
    description: '活动说明',
    startTime: new Date('2099-05-20T08:00:00'),
    endTime: new Date('2099-05-20T10:00:00'),
    registrationStartTime: new Date('2026-01-01T00:00:00'),
    registrationEndTime: new Date('2099-05-19T23:59:59'),
    thresholdType: 'NONE',
    thresholdConfigJson: '{}',
    maxParticipants: null,
    approvalMode: 'AUTO',
    paymentRequired: false,
    priceCents: 0,
    sortOrder: 0,
    status: 1,
    createdAt: new Date('2026-05-20T00:00:00'),
    updatedAt: new Date('2026-05-20T00:00:00'),
  };

  let service: ActivityService;

  beforeEach(() => {
    jest.clearAllMocks();
    publicCacheService.invalidateActivityPublic.mockResolvedValue(0);
    service = new ActivityService(prisma, publicCacheService, uploadService, couponService);
    prisma.tenant.findFirst.mockResolvedValue({ activityEnabled: true });
    prisma.activity.findFirst.mockResolvedValue(activeActivity);
    prisma.activityRegistration.findUnique.mockResolvedValue(null);
    prisma.activityRegistration.count.mockResolvedValue(0);
    prisma.activityRegistration.groupBy.mockResolvedValue([]);
    prisma.activityRegistration.create.mockResolvedValue({ id: 20, status: 'REGISTERED' });
    prisma.memberCard.count.mockResolvedValue(1);
    prisma.booking.count.mockResolvedValue(3);
    couponService.safeAwardPointsByEvent.mockResolvedValue({ status: 'awarded' });
  });

  it('creates owner activity with threshold config json', async () => {
    prisma.activity.create.mockResolvedValue({
      ...activeActivity,
      thresholdType: 'CARD_TEMPLATE',
      thresholdConfigJson: JSON.stringify({ templateIds: [1, 2] }),
    });

    const result = await service.create(1, {
      title: '会员专属活动',
      coverImage: '/uploads/activity/a.jpg',
      thresholdType: 'CARD_TEMPLATE',
      thresholdConfig: { templateIds: [1, 2] },
      status: 1,
    });

    expect(prisma.activity.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId: 1,
          title: '会员专属活动',
          thresholdType: 'CARD_TEMPLATE',
          thresholdConfigJson: JSON.stringify({ templateIds: [1, 2] }),
        }),
      }),
    );
    expect(result.coverImage).toBe('signed:/uploads/activity/a.jpg');
  });

  it('rejects activity access when feature switch is disabled', async () => {
    prisma.tenant.findFirst.mockResolvedValueOnce({ activityEnabled: false });

    await expect(service.findPublicList(1, 7)).rejects.toThrow('当前店铺未开启热门活动功能');
    expect(prisma.activity.findMany).not.toHaveBeenCalled();
  });

  it('uses shared cache for anonymous public list only', async () => {
    prisma.activity.findMany.mockResolvedValue([]);

    await service.findPublicList(1);
    await service.findPublicList(1, 7);

    expect(publicCacheService.getActivityList).toHaveBeenCalledTimes(1);
    expect(prisma.activity.findMany).toHaveBeenCalledTimes(2);
  });

  it('rejects registration when active member card threshold is not satisfied', async () => {
    prisma.activity.findFirst.mockResolvedValueOnce({
      ...activeActivity,
      thresholdType: 'ACTIVE_MEMBER_CARD',
      thresholdConfigJson: '{}',
    });
    prisma.memberCard.count.mockResolvedValueOnce(0);

    await expect(service.register(1, 7, 10)).rejects.toThrow(BadRequestException);
    expect(prisma.activityRegistration.create).not.toHaveBeenCalled();
  });

  it('registers user when card template threshold is satisfied', async () => {
    prisma.activity.findFirst.mockResolvedValueOnce({
      ...activeActivity,
      thresholdType: 'CARD_TEMPLATE',
      thresholdConfigJson: JSON.stringify({ templateIds: [3] }),
    });

    await service.register(1, 7, 10);

    expect(prisma.memberCard.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenantId: 1,
        userId: 7,
        templateId: { in: [3] },
      }),
    });
    expect(prisma.activityRegistration.create).toHaveBeenCalledWith({
      data: {
        tenantId: 1,
        activityId: 10,
        userId: 7,
        status: 'REGISTERED',
        paymentStatus: 'NOT_REQUIRED',
        paymentAmountCents: 0,
        registeredAt: expect.any(Date),
        cancelledAt: null,
        reviewedAt: null,
        reviewedBy: null,
        reviewNote: null,
        paidAt: null,
      },
    });
  });

  it('rejects registration when completed training count is below threshold', async () => {
    prisma.activity.findFirst.mockResolvedValueOnce({
      ...activeActivity,
      thresholdType: 'TRAINING_COUNT',
      thresholdConfigJson: JSON.stringify({ minCount: 5 }),
    });
    prisma.booking.count.mockResolvedValueOnce(2);

    await expect(service.register(1, 7, 10)).rejects.toThrow(BadRequestException);
  });

  it('rejects registration when activity capacity is full', async () => {
    prisma.activity.findFirst.mockResolvedValueOnce({
      ...activeActivity,
      maxParticipants: 1,
    });
    prisma.activityRegistration.count.mockResolvedValueOnce(1);

    await expect(service.register(1, 7, 10)).rejects.toThrow(BadRequestException);
    expect(prisma.activityRegistration.create).not.toHaveBeenCalled();
  });

  it('creates pending review unpaid registration when approval and payment are required', async () => {
    prisma.activity.findFirst.mockResolvedValueOnce({
      ...activeActivity,
      approvalMode: 'MANUAL',
      paymentRequired: true,
      priceCents: 9900,
    });

    await service.register(1, 7, 10);

    expect(prisma.activityRegistration.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        status: 'PENDING_REVIEW',
        paymentStatus: 'UNPAID',
        paymentAmountCents: 9900,
      }),
    });
  });

  it('rejects duplicate active registration', async () => {
    prisma.activityRegistration.findUnique.mockResolvedValueOnce({
      id: 20,
      tenantId: 1,
      activityId: 10,
      userId: 7,
      status: 'REGISTERED',
    });

    await expect(service.register(1, 7, 10)).rejects.toThrow(new BadRequestException('您已报名该活动'));
    expect(prisma.activityRegistration.create).not.toHaveBeenCalled();
  });

  it('approves pending registration by owner', async () => {
    prisma.activityRegistration.findFirst.mockResolvedValueOnce({
      id: 20,
      tenantId: 1,
      activityId: 10,
      userId: 7,
      status: 'PENDING_REVIEW',
    });
    prisma.activityRegistration.update.mockResolvedValueOnce({
      id: 20,
      tenantId: 1,
      activityId: 10,
      userId: 7,
      status: 'APPROVED',
      paymentStatus: 'NOT_REQUIRED',
    });

    const result = await service.reviewRegistration(1, 10, 20, 2, { action: 'APPROVE' });

    expect(prisma.activityRegistration.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 20 },
        data: expect.objectContaining({
          status: 'APPROVED',
          reviewedBy: 2,
        }),
      }),
    );
    expect(result.status).toBe('APPROVED');
  });

  it('marks paid registration through mock payment confirmation', async () => {
    prisma.activityRegistration.findUnique.mockResolvedValueOnce({
      id: 20,
      tenantId: 1,
      activityId: 10,
      userId: 7,
      status: 'REGISTERED',
      paymentStatus: 'UNPAID',
      paymentAmountCents: 9900,
      activity: { paymentRequired: true, priceCents: 9900 },
    });
    prisma.activityRegistration.update.mockResolvedValueOnce({ id: 20, paymentStatus: 'PAID' });

    await service.payRegistration(1, 7, 10);

    expect(prisma.activityRegistration.update).toHaveBeenCalledWith({
      where: { id: 20 },
      data: expect.objectContaining({
        paymentStatus: 'PAID',
        paidAt: expect.any(Date),
      }),
    });
  });

  it('returns success idempotently when paid registration is paid again', async () => {
    const paidRegistration = {
      id: 20,
      tenantId: 1,
      activityId: 10,
      userId: 7,
      status: 'REGISTERED',
      paymentStatus: 'PAID',
      paymentAmountCents: 9900,
      activity: { paymentRequired: true, priceCents: 9900 },
    };
    prisma.activityRegistration.findUnique.mockResolvedValueOnce(paidRegistration);

    const result = await service.payRegistration(1, 7, 10);

    expect(prisma.activityRegistration.update).not.toHaveBeenCalled();
    expect(result).toEqual({ success: true, registration: paidRegistration });
  });

  it('cancels existing registration', async () => {
    prisma.activityRegistration.findUnique.mockResolvedValueOnce({
      id: 20,
      tenantId: 1,
      activityId: 10,
      userId: 7,
      status: 'REGISTERED',
    });

    await service.cancelRegistration(1, 7, 10);

    expect(prisma.activityRegistration.update).toHaveBeenCalledWith({
      where: { id: 20 },
      data: {
        status: 'CANCELLED',
        cancelledAt: expect.any(Date),
      },
    });
  });

  it('marks eligible registration completed and awards activity completion points', async () => {
    prisma.activity.findFirst.mockResolvedValueOnce({
      ...activeActivity,
      paymentRequired: true,
    });
    prisma.activityRegistration.findFirst.mockResolvedValueOnce({
      id: 20,
      tenantId: 1,
      activityId: 10,
      userId: 7,
      status: 'REGISTERED',
      paymentStatus: 'PAID',
      paymentAmountCents: 9900,
    });
    prisma.activityRegistration.update.mockResolvedValueOnce({
      id: 20,
      tenantId: 1,
      activityId: 10,
      userId: 7,
      status: 'COMPLETED',
      paymentStatus: 'PAID',
      paymentAmountCents: 9900,
    });

    const result = await service.completeRegistration(1, 10, 20);

    expect(prisma.activityRegistration.update).toHaveBeenCalledWith({
      where: { id: 20 },
      data: { status: 'COMPLETED' },
      include: { user: { select: { id: true, nickname: true, phone: true, avatar: true } } },
    });
    expect(couponService.safeAwardPointsByEvent).toHaveBeenCalledWith(1, 7, 'ACTIVITY_COMPLETED', {
      relatedId: 20,
    });
    expect(result.status).toBe('COMPLETED');
  });

  it('rejects completion for unpaid paid activity registration', async () => {
    prisma.activity.findFirst.mockResolvedValueOnce({
      ...activeActivity,
      paymentRequired: true,
    });
    prisma.activityRegistration.findFirst.mockResolvedValueOnce({
      id: 20,
      tenantId: 1,
      activityId: 10,
      userId: 7,
      status: 'REGISTERED',
      paymentStatus: 'UNPAID',
    });

    await expect(service.completeRegistration(1, 10, 20)).rejects.toThrow(BadRequestException);
    expect(prisma.activityRegistration.update).not.toHaveBeenCalled();
  });

  it('reports owner registration stats by occupied seats instead of all rows', async () => {
    prisma.activity.findMany.mockResolvedValueOnce([
      {
        ...activeActivity,
        _count: { registrations: 5 },
      },
    ]);
    prisma.activityRegistration.groupBy.mockResolvedValueOnce([
      { activityId: 10, status: 'PENDING_REVIEW', paymentStatus: 'UNPAID', _count: { _all: 1 } },
      { activityId: 10, status: 'REGISTERED', paymentStatus: 'PAID', _count: { _all: 1 } },
      { activityId: 10, status: 'COMPLETED', paymentStatus: 'PAID', _count: { _all: 1 } },
      { activityId: 10, status: 'CANCELLED', paymentStatus: 'NOT_REQUIRED', _count: { _all: 1 } },
      { activityId: 10, status: 'REJECTED', paymentStatus: 'NOT_REQUIRED', _count: { _all: 1 } },
    ]);

    const result = await service.findOwnerList(1);

    expect(result[0]).toEqual(
      expect.objectContaining({
        registrationCount: 3,
        pendingReviewCount: 1,
        registeredCount: 1,
        completedCount: 1,
        cancelledCount: 1,
        rejectedCount: 1,
        paidCount: 2,
        unpaidCount: 1,
      }),
    );
  });
});
