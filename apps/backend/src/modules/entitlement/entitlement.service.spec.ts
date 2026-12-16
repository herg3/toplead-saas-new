import { BadRequestException, NotFoundException } from '@nestjs/common';
import { LedgerType, Prisma } from '@prisma/client';
import { EntitlementService } from './entitlement.service';

describe('EntitlementService（手术 C：权益流水）', () => {
  const tx = {
    entitlementLedger: { findUnique: jest.fn(), create: jest.fn() },
    memberCard: { findFirst: jest.fn(), update: jest.fn() },
  };
  const prisma = {
    $transaction: jest.fn(async (cb: any) => cb(tx)),
  } as any;

  let service: EntitlementService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new EntitlementService(prisma);
    tx.entitlementLedger.create.mockImplementation(async ({ data }: any) => ({
      id: 1,
      ...data,
    }));
    tx.memberCard.update.mockResolvedValue(undefined);
  });

  it('ISSUE：写流水并把卡次数更新为原值 + deltaQty', async () => {
    tx.memberCard.findFirst.mockResolvedValue({
      id: 9,
      tenantId: 5,
      remainingTimes: 0,
      remainingBalance: null,
      storeId: 3,
    });

    await service.apply({
      tenantId: 5,
      memberCardId: 9,
      memberId: 4,
      type: LedgerType.ISSUE,
      deltaQty: 10,
      idempotencyKey: 'card-issue:9',
    });

    expect(tx.memberCard.update).toHaveBeenCalledWith({
      where: { id: 9 },
      data: { remainingTimes: 10 },
    });
    expect(tx.entitlementLedger.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: 'ISSUE',
          deltaQty: 10,
          balanceQtyAfter: 10,
          idempotencyKey: 'card-issue:9',
          storeId: 3,
        }),
      }),
    );
  });

  it('幂等：同 idempotencyKey 已有流水 → 直接返回旧流水，不再改卡也不写新流水', async () => {
    const existing = { id: 5, type: 'ISSUE', idempotencyKey: 'k1' };
    tx.entitlementLedger.findUnique.mockResolvedValue(existing);

    const result = await service.apply({
      tenantId: 5,
      memberCardId: 9,
      memberId: 4,
      type: LedgerType.ISSUE,
      deltaQty: 10,
      idempotencyKey: 'k1',
    });

    expect(result).toBe(existing);
    expect(tx.memberCard.update).not.toHaveBeenCalled();
    expect(tx.entitlementLedger.create).not.toHaveBeenCalled();
  });

  it('CONSUME：次数不足 → BadRequest，且不更新卡', async () => {
    tx.memberCard.findFirst.mockResolvedValue({
      id: 9,
      tenantId: 5,
      remainingTimes: 0,
      remainingBalance: null,
      storeId: 3,
    });

    await expect(
      service.apply({
        tenantId: 5,
        memberCardId: 9,
        memberId: 4,
        type: LedgerType.CONSUME,
        deltaQty: -1,
      }),
    ).rejects.toThrow(BadRequestException);

    expect(tx.memberCard.update).not.toHaveBeenCalled();
    expect(tx.entitlementLedger.create).not.toHaveBeenCalled();
  });

  it('卡不存在（不属于当前租户）→ NotFound', async () => {
    tx.memberCard.findFirst.mockResolvedValue(null);

    await expect(
      service.apply({
        tenantId: 5,
        memberCardId: 9,
        memberId: 4,
        type: LedgerType.CONSUME,
        deltaQty: -1,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('储值卡扣余额：100 → 70，流水带 deltaBalance=-30', async () => {
    tx.memberCard.findFirst.mockResolvedValue({
      id: 9,
      tenantId: 5,
      remainingTimes: null,
      remainingBalance: new Prisma.Decimal(100),
      storeId: 3,
    });

    await service.apply({
      tenantId: 5,
      memberCardId: 9,
      memberId: 4,
      type: LedgerType.CONSUME,
      deltaBalance: -30,
    });

    const updateArgs = tx.memberCard.update.mock.calls[0][0];
    expect(updateArgs.where).toEqual({ id: 9 });
    expect(updateArgs.data.remainingBalance.toString()).toBe('70');

    const ledgerArgs = tx.entitlementLedger.create.mock.calls[0][0];
    expect(ledgerArgs.data.deltaBalance.toString()).toBe('-30');
    expect(ledgerArgs.data.balanceAmountAfter.toString()).toBe('70');
  });

  it('储值卡余额不足 → BadRequest', async () => {
    tx.memberCard.findFirst.mockResolvedValue({
      id: 9,
      tenantId: 5,
      remainingTimes: null,
      remainingBalance: new Prisma.Decimal(10),
      storeId: 3,
    });

    await expect(
      service.apply({
        tenantId: 5,
        memberCardId: 9,
        memberId: 4,
        type: LedgerType.CONSUME,
        deltaBalance: -30,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('期限卡（remainingTimes=null）：不动次数列，只写流水', async () => {
    tx.memberCard.findFirst.mockResolvedValue({
      id: 9,
      tenantId: 5,
      remainingTimes: null,
      remainingBalance: null,
      storeId: 3,
    });

    await service.apply({
      tenantId: 5,
      memberCardId: 9,
      memberId: 4,
      type: LedgerType.CONSUME,
      deltaQty: 0,
    });

    expect(tx.memberCard.update).toHaveBeenCalledWith({ where: { id: 9 }, data: {} });
    expect(tx.entitlementLedger.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ type: 'CONSUME', balanceQtyAfter: null }),
      }),
    );
  });
});
