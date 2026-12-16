import { MemberService } from './member.service';

describe('MemberService card sale links', () => {
  const prisma = {
    store: { findFirst: jest.fn() },
    tenant: {
      findFirst: jest.fn(),
    },
    cardTemplate: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    coach: {
      findFirst: jest.fn(),
    },
    tenantUser: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    memberCard: {
      create: jest.fn(),
    },
    coachCardSaleLink: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    coachCardSaleShare: {
      create: jest.fn(),
    },
    coachReferralReward: {
      upsert: jest.fn(),
    },
  } as any;

  const customerService = {
    recordCardOpening: jest.fn(),
    syncCardSaleEarningForCard: jest.fn(),
  } as any;

  const couponService = {
    safeAwardPointsByEvent: jest.fn(),
  } as any;

  const entitlementService = {
    apply: jest.fn().mockResolvedValue(undefined),
  } as any;

  let service: MemberService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new MemberService(prisma, customerService, couponService, entitlementService);
    prisma.cardTemplate.findFirst.mockResolvedValue({
      id: 1,
      tenantId: 1,
      name: '体验卡',
      type: 'TIMES',
      price: 99,
      times: 3,
      days: null,
      status: 1,
    });
    prisma.cardTemplate.findMany.mockResolvedValue([
      {
        id: 1,
        tenantId: 1,
        name: '体验卡',
        type: 'TIMES',
        price: 99,
        originalPrice: null,
        times: 3,
        days: null,
        description: '体验课权益',
      },
    ]);
    prisma.cardTemplate.create.mockImplementation(async ({ data }: any) => ({ id: 100, ...data }));
    prisma.cardTemplate.update.mockImplementation(async ({ data }: any) => ({ id: 1, ...data }));
    prisma.tenant.findFirst.mockResolvedValue({ id: 1, name: '跃顶', logo: null });
    prisma.coach.findFirst.mockResolvedValue({ id: 2 });
    prisma.tenantUser.findUnique.mockResolvedValue(null);
    prisma.tenantUser.create.mockResolvedValue({ tenantId: 1, userId: 5 });
    prisma.memberCard.create.mockResolvedValue({
      id: 10,
      tenantId: 1,
      userId: 5,
      templateId: 1,
      salesCoachId: 2,
      saleLinkId: 20,
      saleCode: 'CS001',
      saleSource: 'COACH_LINK',
      cardNo: 'T001TEST',
      remainingTimes: 3,
      expiredAt: null,
      createdAt: new Date('2026-05-24T10:00:00.000Z'),
      template: { name: '体验卡', type: 'TIMES' },
    });
    prisma.coachCardSaleLink.findUnique.mockResolvedValue({
      id: 20,
      tenantId: 1,
      coachId: 2,
      templateId: 1,
      code: 'CS001',
      status: 1,
      expiresAt: new Date('2099-01-01T00:00:00.000Z'),
    });
    prisma.coachCardSaleLink.update.mockResolvedValue({});
    prisma.coachCardSaleShare.create.mockResolvedValue({ id: 30 });
    prisma.coachReferralReward.upsert.mockResolvedValue({});
    customerService.recordCardOpening.mockResolvedValue({});
    customerService.syncCardSaleEarningForCard.mockResolvedValue({});
    couponService.safeAwardPointsByEvent.mockResolvedValue({ status: 'awarded' });
  });

  it('parses sale link detail and increments click count', async () => {
    prisma.coach.findFirst.mockResolvedValueOnce({ id: 2, name: '曹思远', avatar: null });

    const result = await service.getCardSaleLinkDetail('cs001');

    expect(result).toEqual(expect.objectContaining({
      saleCode: 'CS001',
      templateId: 1,
      coach: expect.objectContaining({ id: 2, name: '曹思远' }),
      path: expect.stringContaining('saleCode=CS001'),
    }));
    expect(prisma.coachCardSaleLink.update).toHaveBeenCalledWith({
      where: { id: 20 },
      data: {
        clickCount: { increment: 1 },
        lastClickedAt: expect.any(Date),
      },
    });
  });

  it('attributes user purchase to coach sale link and creates commission', async () => {
    const result = await service.purchaseMemberCard(1, 5, 1, 'cs001');

    expect(prisma.memberCard.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          salesCoachId: 2,
          saleLinkId: 20,
          saleCode: 'CS001',
          saleSource: 'COACH_LINK',
        }),
      }),
    );
    expect(customerService.recordCardOpening).toHaveBeenCalledWith(
      1,
      5,
      expect.objectContaining({ salesCoachId: 2, saleSource: 'COACH_LINK' }),
    );
    expect(customerService.syncCardSaleEarningForCard).toHaveBeenCalledWith(1, 10);
    expect(prisma.coachCardSaleLink.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 20 },
        data: expect.objectContaining({ orderCount: { increment: 1 } }),
      }),
    );
    expect(result.card.salesCoachId).toBe(2);
    expect(result.card.saleSource).toBe('COACH_LINK');
  });

  it('keeps normal self purchase unassigned without saleCode', async () => {
    prisma.memberCard.create.mockResolvedValueOnce({
      id: 11,
      tenantId: 1,
      userId: 5,
      templateId: 1,
      salesCoachId: null,
      saleSource: 'SELF',
      cardNo: 'T001SELF',
      remainingTimes: 3,
      expiredAt: null,
      createdAt: new Date('2026-05-24T10:00:00.000Z'),
      template: { name: '体验卡', type: 'TIMES' },
    });

    const result = await service.purchaseMemberCard(1, 5, 1);

    expect(prisma.coachCardSaleLink.findUnique).not.toHaveBeenCalled();
    expect(customerService.syncCardSaleEarningForCard).not.toHaveBeenCalled();
    expect(prisma.memberCard.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          salesCoachId: null,
          saleLinkId: null,
          saleCode: null,
          saleSource: 'SELF',
        }),
      }),
    );
    expect(result.card.salesCoachId).toBeNull();
    expect(result.card.saleSource).toBe('SELF');
  });

  it('rejects template mismatch for a sale link', async () => {
    prisma.coachCardSaleLink.findUnique.mockResolvedValueOnce({
      id: 20,
      tenantId: 1,
      coachId: 2,
      templateId: 99,
      code: 'CS001',
      status: 1,
      expiresAt: new Date('2099-01-01T00:00:00.000Z'),
    });

    await expect(service.purchaseMemberCard(1, 5, 1, 'CS001')).rejects.toThrow('saleCode is required');
    expect(prisma.memberCard.create).not.toHaveBeenCalled();
  });

  it('rejects cross-tenant sale link', async () => {
    prisma.coachCardSaleLink.findUnique.mockResolvedValueOnce({
      id: 20,
      tenantId: 2,
      coachId: 2,
      templateId: 1,
      code: 'CS001',
      status: 1,
      expiresAt: new Date('2099-01-01T00:00:00.000Z'),
    });

    await expect(service.purchaseMemberCard(1, 5, 1, 'CS001')).rejects.toThrow('saleCode is required');
    expect(prisma.memberCard.create).not.toHaveBeenCalled();
  });

  it('rejects disabled sale link', async () => {
    prisma.coachCardSaleLink.findUnique.mockResolvedValueOnce({
      id: 20,
      tenantId: 1,
      coachId: 2,
      templateId: 1,
      code: 'CS001',
      status: 0,
      expiresAt: new Date('2099-01-01T00:00:00.000Z'),
    });

    await expect(service.purchaseMemberCard(1, 5, 1, 'CS001')).rejects.toThrow('saleCode is required');
    expect(prisma.memberCard.create).not.toHaveBeenCalled();
  });

  it('rejects expired sale link', async () => {
    prisma.coachCardSaleLink.findUnique.mockResolvedValueOnce({
      id: 20,
      tenantId: 1,
      coachId: 2,
      templateId: 1,
      code: 'CS001',
      status: 1,
      expiresAt: new Date('2020-01-01T00:00:00.000Z'),
    });

    await expect(service.purchaseMemberCard(1, 5, 1, 'CS001')).rejects.toThrow('saleCode is required');
    expect(prisma.memberCard.create).not.toHaveBeenCalled();
  });

  it('rejects sale link when coach is disabled', async () => {
    prisma.coach.findFirst.mockResolvedValueOnce(null);

    await expect(service.purchaseMemberCard(1, 5, 1, 'CS001')).rejects.toThrow('saleCode is required');
    expect(prisma.memberCard.create).not.toHaveBeenCalled();
  });

  it('rejects purchase when selected template is unavailable', async () => {
    prisma.cardTemplate.findFirst.mockResolvedValueOnce(null);

    await expect(service.purchaseMemberCard(1, 5, 1, 'CS001')).rejects.toThrow('card sale link not found');
    expect(prisma.coachCardSaleLink.findUnique).not.toHaveBeenCalled();
    expect(prisma.memberCard.create).not.toHaveBeenCalled();
  });

  it('creates card template with fixed commission config', async () => {
    await service.createCardTemplate(1, {
      name: 'Gold',
      type: 'TIMES',
      price: 1000,
      times: 10,
      commissionMode: 'FIXED',
      commissionAmount: 88.8,
    } as any);

    expect(prisma.cardTemplate.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId: 1,
          commissionMode: 'FIXED',
          commissionRate: null,
          commissionAmount: expect.anything(),
        }),
      }),
    );
    expect(String(prisma.cardTemplate.create.mock.calls[0][0].data.commissionAmount)).toBe('88.8');
  });

  it('rejects rate commission outside 0 to 1', async () => {
    await expect(service.createCardTemplate(1, {
      name: 'Gold',
      type: 'TIMES',
      price: 1000,
      times: 10,
      commissionMode: 'RATE',
      commissionRate: 1.2,
    } as any)).rejects.toThrow();

    expect(prisma.cardTemplate.create).not.toHaveBeenCalled();
  });

  it('updates card template and clears commission fields when disabled', async () => {
    prisma.cardTemplate.findFirst.mockResolvedValueOnce({
      id: 1,
      tenantId: 1,
      commissionMode: 'RATE',
      commissionRate: 0.2,
      commissionAmount: null,
    });

    await service.updateCardTemplate(1, 1, { commissionMode: 'NONE' } as any);

    expect(prisma.cardTemplate.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: expect.objectContaining({
        commissionMode: 'NONE',
        commissionRate: null,
        commissionAmount: null,
      }),
    });
  });
});
