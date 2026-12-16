import { ConfigService } from '@nestjs/config';
import { RedisService } from './redis.service';

describe('RedisService', () => {
  const disabledConfig = {
    get: jest.fn((key: string, fallback?: unknown) => {
      if (key === 'REDIS_ENABLED') return 'false';
      if (fallback !== undefined) return fallback;
      return undefined;
    }),
  } as unknown as ConfigService;

  it('degrades to no-op semantics when redis is disabled', async () => {
    const service = new RedisService(disabledConfig);

    await expect(service.get('missing')).resolves.toBeNull();
    await expect(service.set('key', 'value', { ttlSeconds: 60 })).resolves.toBe(false);
    await expect(service.del('key')).resolves.toBe(false);
    await expect(service.deleteByPrefix('prefix:')).resolves.toBe(0);
    await expect(service.getJson('json')).resolves.toBeNull();
    await expect(service.setNx('lock', 'value', 30)).resolves.toBe(false);
    await expect(service.acquireLock('lock', 30)).resolves.toBeNull();
    await expect(service.releaseLock({ key: 'lock', value: 'v', ttlSeconds: 30 })).resolves.toBe(false);
  });

  it('returns null for invalid cached json payload', async () => {
    const service = new RedisService(disabledConfig);
    jest.spyOn(service, 'get').mockResolvedValueOnce('not-json');

    await expect(service.getJson('broken')).resolves.toBeNull();
  });

  it('scans and deletes raw redis keys by prefix', async () => {
    const service = new RedisService(disabledConfig);
    const client = {
      scan: jest
        .fn()
        .mockResolvedValueOnce(['1', ['toplede:public-cache:mall:tenant:1:config']])
        .mockResolvedValueOnce(['0', ['toplede:public-cache:mall:tenant:1:products:category:0:keyword:0']]),
      call: jest.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(1),
    } as any;

    jest.spyOn(service as any, 'getUsableClient').mockResolvedValue(client);
    (service as any).keyPrefix = 'toplede';

    await expect(service.deleteByPrefix('public-cache:mall:tenant:1:')).resolves.toBe(2);
    expect(client.scan).toHaveBeenNthCalledWith(
      1,
      '0',
      'MATCH',
      'toplede:public-cache:mall:tenant:1:*',
      'COUNT',
      100,
    );
    expect(client.call).toHaveBeenNthCalledWith(1, 'DEL', 'toplede:public-cache:mall:tenant:1:config');
  });
});
