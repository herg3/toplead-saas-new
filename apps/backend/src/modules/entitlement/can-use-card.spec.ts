import { Prisma } from '@prisma/client';
import { CARD_REASON_MESSAGES, canUseCard, type CardReason } from './can-use-card';

const at = new Date('2026-12-16T10:00:00Z');

describe('canUseCard（docs 05 §6.1 判定函数）', () => {
  const timesCard = {
    status: 1,
    remainingTimes: 5,
    remainingBalance: null,
    expiredAt: null,
    frozenUntil: null,
    boundCoachId: null,
  };
  const timesTemplate = { type: 'TIMES' };

  it('正常次卡 → ok', () => {
    expect(canUseCard(timesCard, timesTemplate, { at })).toEqual({ ok: true, reason: 'OK' });
  });

  it('次卡次数为 0 → NO_QUANTITY', () => {
    const r = canUseCard({ ...timesCard, remainingTimes: 0 }, timesTemplate, { at });
    expect(r).toEqual({ ok: false, reason: 'NO_QUANTITY' });
  });

  it('legacy status=0（已用完）的次卡 → NO_QUANTITY', () => {
    const r = canUseCard({ ...timesCard, status: 0 }, timesTemplate, { at });
    expect(r).toEqual({ ok: false, reason: 'NO_QUANTITY' });
  });

  it('status=3 → REFUNDED', () => {
    const r = canUseCard({ ...timesCard, status: 3 }, timesTemplate, { at });
    expect(r).toEqual({ ok: false, reason: 'REFUNDED' });
  });

  it('status=2 → EXPIRED', () => {
    const r = canUseCard({ ...timesCard, status: 2 }, timesTemplate, { at });
    expect(r).toEqual({ ok: false, reason: 'EXPIRED' });
  });

  it('frozenUntil 在未来 → FROZEN', () => {
    const r = canUseCard(
      { ...timesCard, frozenUntil: '2026-12-20T00:00:00Z' },
      timesTemplate,
      { at },
    );
    expect(r).toEqual({ ok: false, reason: 'FROZEN' });
  });

  it('过期 3 天（在 15 天宽限内）→ ok 且 needRenew', () => {
    const r = canUseCard(
      { ...timesCard, expiredAt: '2026-12-13T10:00:00Z' },
      timesTemplate,
      { at },
    );
    expect(r).toEqual({ ok: true, reason: 'OK', needRenew: true });
  });

  it('过期 20 天（超过 15 天宽限）→ EXPIRED', () => {
    const r = canUseCard(
      { ...timesCard, expiredAt: '2026-11-26T10:00:00Z' },
      timesTemplate,
      { at },
    );
    expect(r).toEqual({ ok: false, reason: 'EXPIRED' });
  });

  it('门店不在模板可用范围 → STORE_NOT_ALLOWED', () => {
    const r = canUseCard(
      timesCard,
      { type: 'TIMES', storeIds: [1] },
      { at, storeId: 2 },
    );
    expect(r).toEqual({ ok: false, reason: 'STORE_NOT_ALLOWED' });
  });

  it('课程类型不在模板可用范围 → COURSE_TYPE_NOT_ALLOWED', () => {
    const r = canUseCard(
      timesCard,
      { type: 'TIMES', courseTypes: ['GROUP'] },
      { at, courseType: 'PRIVATE' },
    );
    expect(r).toEqual({ ok: false, reason: 'COURSE_TYPE_NOT_ALLOWED' });
  });

  it('绑定了教练但约的是别的教练 → COACH_MISMATCH', () => {
    const r = canUseCard(
      { ...timesCard, boundCoachId: 5 },
      timesTemplate,
      { at, coachId: 6 },
    );
    expect(r).toEqual({ ok: false, reason: 'COACH_MISMATCH' });
  });

  it('储值卡余额 < 课程价 → NO_BALANCE；余额够 → ok', () => {
    const storedCard = {
      status: 1,
      remainingTimes: null,
      remainingBalance: new Prisma.Decimal(50),
      expiredAt: null,
      frozenUntil: null,
      boundCoachId: null,
    };

    expect(
      canUseCard(storedCard, { type: 'STORED_VALUE' }, { at, price: 60 }),
    ).toEqual({ ok: false, reason: 'NO_BALANCE' });

    expect(
      canUseCard(storedCard, { type: 'STORED_VALUE' }, { at, price: 30 }),
    ).toEqual({ ok: true, reason: 'OK' });
  });

  it('无限卡（UNLIMITED）→ ok', () => {
    const r = canUseCard(
      { status: 1, remainingTimes: null, expiredAt: null },
      { type: 'UNLIMITED' },
      { at },
    );
    expect(r).toEqual({ ok: true, reason: 'OK' });
  });

  it('所有 CardReason 都有中文文案', () => {
    const reasons: CardReason[] = [
      'OK', 'FROZEN', 'EXPIRED', 'REFUNDED', 'NEED_REASSIGN',
      'STORE_NOT_ALLOWED', 'COURSE_TYPE_NOT_ALLOWED', 'COACH_MISMATCH',
      'NO_QUANTITY', 'NO_BALANCE',
    ];
    for (const r of reasons) {
      expect(CARD_REASON_MESSAGES[r]).toBeTruthy();
    }
  });
});
