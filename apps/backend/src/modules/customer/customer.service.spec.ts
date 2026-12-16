import { BadRequestException } from '@nestjs/common';
import { CustomerService } from './customer.service';

describe('CustomerService', () => {
  const uploadService = {
    createResponseSignedUrl: jest.fn((value?: string | null) => value || ''),
  } as any;

  function createService(prismaOverrides: Record<string, any> = {}) {
    const tx = {
      customerCoachAssignment: {
        updateMany: jest.fn(),
        create: jest.fn(),
      },
      customerProfile: {
        update: jest.fn(),
      },
      customerProfileAudit: {
        create: jest.fn(),
      },
    };

    const prisma = {
      user: {
        findFirst: jest.fn(async () => ({ id: 11 })),
      },
      coach: {
        findFirst: jest.fn(async () => null),
        findMany: jest.fn(async () => []),
      },
      customerProfile: {
        findUnique: jest.fn(async () => null),
        create: jest.fn(async ({ data }: any) => ({ id: 1, ...data, createdAt: new Date(), updatedAt: new Date() })),
        update: jest.fn(async ({ data }: any) => ({ id: 1, tenantId: 1, userId: 11, ...data })),
        findMany: jest.fn(async () => []),
        count: jest.fn(async () => 0),
      },
      customerCoachAssignment: {
        findFirst: jest.fn(async () => null),
        updateMany: jest.fn(),
        create: jest.fn(async ({ data }: any) => ({ id: 1, ...data })),
        findMany: jest.fn(async () => []),
      },
      customerProfileAudit: {
        create: jest.fn(),
      },
      memberCard: {
        findFirst: jest.fn(),
        findMany: jest.fn(async () => []),
        count: jest.fn(async () => 0),
        update: jest.fn(),
      },
      coachEarning: {
        findFirst: jest.fn(async () => null),
        create: jest.fn(async ({ data }: any) => ({ id: 1, ...data })),
        update: jest.fn(async ({ data }: any) => ({ id: 1, ...data })),
        delete: jest.fn(async () => ({})),
      },
      coachReferralReward: {
        findFirst: jest.fn(async () => null),
        update: jest.fn(async ({ data }: any) => ({
          id: 1,
          tenantId: 1,
          coachId: 7,
          saleLinkId: null,
          memberCardId: 10,
          referredUserId: 11,
          sourceShareId: null,
          status: data.status,
          rewardAmount: data.rewardAmount,
          reason: data.reason,
          auditedBy: data.auditedBy,
          auditedAt: data.auditedAt,
          createdAt: new Date('2026-05-25T09:00:00.000Z'),
          updatedAt: new Date('2026-05-25T09:00:00.000Z'),
          coach: { id: 7, name: 'Coach A' },
        })),
      },
      booking: {
        count: jest.fn(async () => 0),
        findFirst: jest.fn(async () => null),
        findMany: jest.fn(async () => []),
      },
      trainingRecord: {
        findFirst: jest.fn(async () => null),
        findMany: jest.fn(async () => []),
      },
      studentFollowUp: {
        create: jest.fn(),
        findMany: jest.fn(async () => []),
      },
      $transaction: jest.fn(async (callback: any) => callback(tx)),
      ...prismaOverrides,
    } as any;

    return { service: new CustomerService(prisma, uploadService), prisma, tx };
  }

  it('records self purchase as unassigned customer profile', async () => {
    const { service, prisma } = createService();

    await service.recordCardOpening(1, 11, {
      salesCoachId: null,
      saleSource: 'SELF',
      openedAt: new Date('2026-05-24T10:00:00.000Z'),
    });

    expect(prisma.customerProfile.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId: 1,
          userId: 11,
          responsibleCoachId: null,
        }),
      }),
    );
    expect(prisma.customerCoachAssignment.create).not.toHaveBeenCalled();
  });

  it('records owner card opening with sales coach and creates responsibility assignment', async () => {
    const { service, prisma } = createService({
      coach: {
        findFirst: jest.fn(async () => ({ id: 7, name: '王教练', userId: 70 })),
        findMany: jest.fn(async () => []),
      },
    });

    await service.recordCardOpening(1, 11, {
      salesCoachId: 7,
      saleSource: 'OWNER',
      openedAt: new Date('2026-05-24T10:00:00.000Z'),
      operatorId: 99,
    });

    expect(prisma.customerProfile.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          responsibleCoachId: 7,
          firstCardOpenedAt: new Date('2026-05-24T10:00:00.000Z'),
        }),
      }),
    );
    expect(prisma.customerCoachAssignment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId: 1,
          userId: 11,
          coachId: 7,
          assignedBy: 99,
        }),
      }),
    );
  });

  it('transfers customer by closing old assignment and creating a new one', async () => {
    const { service, prisma, tx } = createService({
      coach: {
        findFirst: jest.fn(async () => ({ id: 8, name: '李教练', userId: 80 })),
        findMany: jest.fn(async () => []),
      },
      customerProfile: {
        findUnique: jest.fn(async () => ({
          id: 1,
          tenantId: 1,
          userId: 11,
          responsibleCoachId: 7,
          user: { id: 11, phone: '13900000001' },
          responsibleCoach: { id: 7, name: '王教练' },
        })),
        update: jest.fn(),
        findMany: jest.fn(async () => []),
        count: jest.fn(async () => 0),
      },
    });

    await service.transferCustomerCoach(1, 11, 8, 99, '用户更换训练方向');

    expect(prisma.$transaction).toHaveBeenCalled();
    expect(tx.customerCoachAssignment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenantId: 1, userId: 11, endedAt: null },
        data: expect.objectContaining({ endedBy: 99 }),
      }),
    );
    expect(tx.customerCoachAssignment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId: 1,
          userId: 11,
          coachId: 8,
          assignedBy: 99,
          reason: '用户更换训练方向',
        }),
      }),
    );
  });

  it('requires transfer reason', async () => {
    const { service } = createService();

    await expect(service.transferCustomerCoach(1, 11, 8, 99, '')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('uses card-template rate commission before coach default commission', async () => {
    const { service, prisma } = createService({
      memberCard: {
        findFirst: jest.fn(async () => ({
          id: 10,
          tenantId: 1,
          salesCoachId: 7,
          status: 1,
          refundedAt: null,
          voidedAt: null,
          saleAmount: 1000,
          cardNo: 'CARD001',
          soldAt: new Date('2026-05-25T10:00:00.000Z'),
          createdAt: new Date('2026-05-25T09:00:00.000Z'),
          template: {
            name: 'Gold',
            price: 1000,
            commissionMode: 'RATE',
            commissionRate: 0.12,
            commissionAmount: null,
          },
          salesCoach: { id: 7, name: 'Coach A', commissionRate: 0.3 },
        })),
        findMany: jest.fn(async () => []),
        count: jest.fn(async () => 0),
        update: jest.fn(),
      },
    });

    await service.syncCardSaleEarningForCard(1, 10);

    expect(prisma.coachEarning.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          coachId: 7,
          memberCardId: 10,
          type: 'card_sale',
        }),
      }),
    );
    expect(String(prisma.coachEarning.create.mock.calls[0][0].data.amount)).toBe('120');
  });

  it('uses fixed card-template commission amount for card sale earning', async () => {
    const { service, prisma } = createService({
      memberCard: {
        findFirst: jest.fn(async () => ({
          id: 11,
          tenantId: 1,
          salesCoachId: 7,
          status: 1,
          refundedAt: null,
          voidedAt: null,
          saleAmount: 1000,
          cardNo: 'CARD002',
          soldAt: null,
          createdAt: new Date('2026-05-25T09:00:00.000Z'),
          template: {
            name: 'Gold',
            price: 1000,
            commissionMode: 'FIXED',
            commissionRate: null,
            commissionAmount: 66.6,
          },
          salesCoach: { id: 7, name: 'Coach A', commissionRate: 0.3 },
        })),
        findMany: jest.fn(async () => []),
        count: jest.fn(async () => 0),
        update: jest.fn(),
      },
    });

    await service.syncCardSaleEarningForCard(1, 11);

    expect(String(prisma.coachEarning.create.mock.calls[0][0].data.amount)).toBe('66.6');
  });

  it('removes card sale earning when card-template commission is disabled', async () => {
    const { service, prisma } = createService({
      memberCard: {
        findFirst: jest.fn(async () => ({
          id: 12,
          tenantId: 1,
          salesCoachId: 7,
          status: 1,
          refundedAt: null,
          voidedAt: null,
          saleAmount: 1000,
          cardNo: 'CARD003',
          soldAt: null,
          createdAt: new Date('2026-05-25T09:00:00.000Z'),
          template: {
            name: 'Gold',
            price: 1000,
            commissionMode: 'NONE',
            commissionRate: null,
            commissionAmount: null,
          },
          salesCoach: { id: 7, name: 'Coach A', commissionRate: 0.3 },
        })),
        findMany: jest.fn(async () => []),
        count: jest.fn(async () => 0),
        update: jest.fn(),
      },
      coachEarning: {
        findFirst: jest.fn(async () => ({ id: 99, status: 1, coachId: 7, amount: 300 })),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(async () => ({})),
      },
    });

    await service.syncCardSaleEarningForCard(1, 12);

    expect(prisma.coachEarning.delete).toHaveBeenCalledWith({ where: { id: 99 } });
    expect(prisma.coachEarning.create).not.toHaveBeenCalled();
  });

  it('settles approved referral reward only after approval', async () => {
    const { service, prisma } = createService({
      coachReferralReward: {
        findFirst: jest.fn(async () => ({
          id: 20,
          tenantId: 1,
          coachId: 7,
          status: 'APPROVED',
          rewardAmount: 25,
        })),
        update: jest.fn(async ({ data }: any) => ({
          id: 20,
          tenantId: 1,
          coachId: 7,
          status: data.status,
          rewardAmount: data.rewardAmount,
          reason: data.reason,
          auditedBy: data.auditedBy,
          auditedAt: data.auditedAt,
          createdAt: new Date('2026-05-25T09:00:00.000Z'),
          updatedAt: new Date('2026-05-25T09:00:00.000Z'),
          coach: { id: 7, name: 'Coach A' },
        })),
      },
    });

    const result = await service.auditReferralReward(1, 20, 99, {
      action: 'SETTLE',
      reason: '商家后台标记已结算',
    });

    expect(result.status).toBe('SETTLED');
    expect(prisma.coachReferralReward.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'SETTLED',
          auditedBy: 99,
        }),
      }),
    );
  });

  it('rejects settling referral reward before approval', async () => {
    const { service, prisma } = createService({
      coachReferralReward: {
        findFirst: jest.fn(async () => ({
          id: 21,
          tenantId: 1,
          coachId: 7,
          status: 'PENDING',
          rewardAmount: 25,
        })),
        update: jest.fn(),
      },
    });

    await expect(service.auditReferralReward(1, 21, 99, { action: 'SETTLE' })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.coachReferralReward.update).not.toHaveBeenCalled();
  });

  it('rejects re-auditing non-pending referral reward', async () => {
    const { service, prisma } = createService({
      coachReferralReward: {
        findFirst: jest.fn(async () => ({
          id: 22,
          tenantId: 1,
          coachId: 7,
          status: 'SETTLED',
          rewardAmount: 25,
        })),
        update: jest.fn(),
      },
    });

    await expect(service.auditReferralReward(1, 22, 99, { action: 'REJECT' })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.coachReferralReward.update).not.toHaveBeenCalled();
  });

  it('lists historical customers that are no longer assigned to current coach', async () => {
    const endedAt = new Date('2026-05-24T12:00:00.000Z');
    const { service } = createService({
      coach: {
        findFirst: jest.fn(async () => ({ id: 7, name: '王教练', userId: 70, avatar: '' })),
        findMany: jest.fn(async () => []),
      },
      customerCoachAssignment: {
        findFirst: jest.fn(async () => null),
        updateMany: jest.fn(),
        create: jest.fn(),
        findMany: jest.fn(async () => [
          {
            id: 1,
            tenantId: 1,
            userId: 11,
            coachId: 7,
            startedAt: new Date('2026-05-01T00:00:00.000Z'),
            endedAt,
            reason: '转交给康复教练',
            createdAt: new Date('2026-05-01T00:00:00.000Z'),
            user: { id: 11, phone: '13900000001', nickname: '张三', avatar: '', gender: 0, birthday: null },
          },
          {
            id: 2,
            tenantId: 1,
            userId: 12,
            coachId: 7,
            startedAt: new Date('2026-05-02T00:00:00.000Z'),
            endedAt,
            reason: '再次转回本人前的历史',
            createdAt: new Date('2026-05-02T00:00:00.000Z'),
            user: { id: 12, phone: '13900000002', nickname: '李四', avatar: '', gender: 0, birthday: null },
          },
        ]),
      },
      customerProfile: {
        findUnique: jest.fn(async () => null),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(async () => 0),
        findMany: jest.fn(async () => [
          {
            id: 1,
            tenantId: 1,
            userId: 11,
            responsibleCoachId: 8,
            user: { id: 11, phone: '13900000001', nickname: '张三', avatar: '', gender: 0, birthday: null },
            responsibleCoach: { id: 8, name: '李教练', avatar: '' },
          },
          {
            id: 2,
            tenantId: 1,
            userId: 12,
            responsibleCoachId: 7,
            user: { id: 12, phone: '13900000002', nickname: '李四', avatar: '', gender: 0, birthday: null },
            responsibleCoach: { id: 7, name: '王教练', avatar: '' },
          },
        ]),
      },
    });

    const result = await service.findHistoricalCoachCustomers(1, 70, { page: 1, pageSize: 10 });

    expect(result.total).toBe(1);
    expect(result.items[0]).toEqual(
      expect.objectContaining({
        userId: 11,
        responsibleCoachName: '李教练',
        historicalAssignment: expect.objectContaining({
          endedAt,
          reason: '转交给康复教练',
        }),
      }),
    );
  });
});
