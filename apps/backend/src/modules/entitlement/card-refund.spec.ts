import { Prisma } from '@prisma/client';
import { calcCardRefund } from './card-refund';

describe('calcCardRefund（退卡可退金额）', () => {
  const now = new Date('2026-12-16T00:00:00Z');

  it('次卡：saleAmount / times × 剩余次数（999/10 × 7 = 699.3）', () => {
    const r = calcCardRefund(
      {
        saleAmount: 999,
        remainingTimes: 7,
        template: { type: 'TIMES', times: 10 },
      },
      now,
    );
    expect(r.toString()).toBe('699.3');
  });

  it('次卡：有 paidUnitPrice 时优先用它（paidUnitPrice 100 × 3 = 300）', () => {
    const r = calcCardRefund(
      {
        saleAmount: 999,
        paidUnitPrice: 100,
        remainingTimes: 3,
        template: { type: 'TIMES', times: 10 },
      },
      now,
    );
    expect(r.toString()).toBe('300');
  });

  it('次卡：剩余 0 次 → 0', () => {
    const r = calcCardRefund(
      { saleAmount: 999, remainingTimes: 0, template: { type: 'TIMES', times: 10 } },
      now,
    );
    expect(r.toString()).toBe('0');
  });

  it('储值卡：剩余余额即退（30.5）', () => {
    const r = calcCardRefund(
      {
        saleAmount: 100,
        remainingTimes: null,
        remainingBalance: new Prisma.Decimal('30.5'),
        template: { type: 'STORED_VALUE' },
      },
      now,
    );
    expect(r.toString()).toBe('30.5');
  });

  it('期限卡：按剩余天数折算（199 / 30 天 × 15 天 = 99.5）', () => {
    const expiredAt = new Date(now.getTime() + 15 * 86400000);
    const r = calcCardRefund(
      {
        saleAmount: 199,
        remainingTimes: null,
        expiredAt,
        template: { type: 'DURATION', days: 30 },
      },
      now,
    );
    expect(r.toString()).toBe('99.5');
  });

  it('期限卡：已过期 → 0', () => {
    const expiredAt = new Date(now.getTime() - 86400000);
    const r = calcCardRefund(
      {
        saleAmount: 199,
        remainingTimes: null,
        expiredAt,
        template: { type: 'DURATION', days: 30 },
      },
      now,
    );
    expect(r.toString()).toBe('0');
  });

  it('无限卡 / 未知类型 → 0', () => {
    expect(
      calcCardRefund(
        { saleAmount: 999, remainingTimes: null, template: { type: 'UNLIMITED' } },
        now,
      ).toString(),
    ).toBe('0');
  });
});
