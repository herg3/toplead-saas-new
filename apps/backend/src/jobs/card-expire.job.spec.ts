import { CardExpireJob } from './card-expire.job';

describe('CardExpireJob', () => {
  const entitlementService = {
    expireOverdueCards: jest.fn(),
  } as any;

  let job: CardExpireJob;

  beforeEach(() => {
    jest.clearAllMocks();
    job = new CardExpireJob(entitlementService);
  });

  it('每日任务调用 expireOverdueCards 并返回结果', async () => {
    entitlementService.expireOverdueCards.mockResolvedValue({ expired: 3 });

    const result = await job.handleCardExpire();

    expect(entitlementService.expireOverdueCards).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ expired: 3 });
  });

  it('出错时记录并重新抛出（不吞异常）', async () => {
    entitlementService.expireOverdueCards.mockRejectedValue(new Error('db down'));

    await expect(job.handleCardExpire()).rejects.toThrow('db down');
  });
});
