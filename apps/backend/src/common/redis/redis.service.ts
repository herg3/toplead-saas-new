import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

type RedisSetOptions = {
  ttlSeconds?: number;
};

type RedisLock = {
  key: string;
  value: string;
  ttlSeconds: number;
};

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly enabled: boolean;
  private readonly client?: Redis;
  private readonly keyPrefix: string;
  private warnedUnavailable = false;

  constructor(private readonly configService: ConfigService) {
    this.enabled = String(this.configService.get('REDIS_ENABLED', 'false')).trim().toLowerCase() === 'true';
    this.keyPrefix = String(this.configService.get('REDIS_KEY_PREFIX', 'toplede')).trim() || 'toplede';

    if (!this.enabled) {
      return;
    }

    const host = this.configService.get<string>('REDIS_HOST', '127.0.0.1');
    const port = Number(this.configService.get<number>('REDIS_PORT', 6379));
    const password = this.configService.get<string>('REDIS_PASSWORD') || undefined;
    const db = Number(this.configService.get<number>('REDIS_DB', 0));
    const connectTimeout = Number(this.configService.get<number>('REDIS_CONNECT_TIMEOUT_MS', 3000));

    this.client = new Redis({
      host,
      port,
      password,
      db,
      keyPrefix: `${this.keyPrefix}:`,
      connectTimeout,
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableReadyCheck: true,
    });

    this.client.on('error', (error) => {
      this.warnUnavailable(error);
    });
  }

  isEnabled() {
    return this.enabled;
  }

  async isAvailable(): Promise<boolean> {
    return Boolean(await this.getUsableClient());
  }

  async onModuleDestroy() {
    if (!this.client) return;
    try {
      await this.client.quit();
    } catch {
      this.client.disconnect();
    }
  }

  async get(key: string): Promise<string | null> {
    const client = await this.getUsableClient();
    if (!client) return null;
    try {
      return await client.get(key);
    } catch (error) {
      this.warnUnavailable(error);
      return null;
    }
  }

  async set(key: string, value: string, options: RedisSetOptions = {}): Promise<boolean> {
    const client = await this.getUsableClient();
    if (!client) return false;
    try {
      if (options.ttlSeconds && options.ttlSeconds > 0) {
        await client.set(key, value, 'EX', options.ttlSeconds);
      } else {
        await client.set(key, value);
      }
      return true;
    } catch (error) {
      this.warnUnavailable(error);
      return false;
    }
  }

  async del(key: string): Promise<boolean> {
    const client = await this.getUsableClient();
    if (!client) return false;
    try {
      await client.del(key);
      return true;
    } catch (error) {
      this.warnUnavailable(error);
      return false;
    }
  }

  async deleteByPrefix(prefix: string): Promise<number> {
    const client = await this.getUsableClient();
    if (!client) return 0;

    const rawPrefix = `${this.keyPrefix}:${prefix}`;
    let cursor = '0';
    let deleted = 0;

    try {
      do {
        const result = (await client.scan(cursor, 'MATCH', `${rawPrefix}*`, 'COUNT', 100)) as [string, string[]];
        cursor = result[0];
        const keys = result[1] || [];
        if (keys.length) {
          const batchDeleted = await client.call('DEL', ...keys);
          deleted += Number(batchDeleted || 0);
        }
      } while (cursor !== '0');

      return deleted;
    } catch (error) {
      this.warnUnavailable(error);
      return deleted;
    }
  }

  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async setJson(key: string, value: unknown, options: RedisSetOptions = {}): Promise<boolean> {
    return this.set(key, JSON.stringify(value), options);
  }

  async setNx(key: string, value: string, ttlSeconds: number): Promise<boolean> {
    const client = await this.getUsableClient();
    if (!client) return false;
    try {
      const result = await client.set(key, value, 'EX', Math.max(1, ttlSeconds), 'NX');
      return result === 'OK';
    } catch (error) {
      this.warnUnavailable(error);
      return false;
    }
  }

  async acquireLock(key: string, ttlSeconds: number): Promise<RedisLock | null> {
    const value = `${process.pid}:${Date.now()}:${Math.random().toString(36).slice(2, 10)}`;
    const acquired = await this.setNx(key, value, ttlSeconds);
    if (!acquired) return null;
    return { key, value, ttlSeconds };
  }

  async releaseLock(lock: RedisLock | null | undefined): Promise<boolean> {
    if (!lock) return false;
    const client = await this.getUsableClient();
    if (!client) return false;
    try {
      const result = await client.eval(
        `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
        `,
        1,
        lock.key,
        lock.value,
      );
      return Number(result) === 1;
    } catch (error) {
      this.warnUnavailable(error);
      return false;
    }
  }

  private async getUsableClient(): Promise<Redis | null> {
    if (!this.enabled || !this.client) return null;
    try {
      if (this.client.status === 'wait') {
        await this.client.connect();
      }
      return this.client;
    } catch (error) {
      this.warnUnavailable(error);
      return null;
    }
  }

  private warnUnavailable(error: unknown) {
    if (this.warnedUnavailable) return;
    this.warnedUnavailable = true;
    const message = error instanceof Error ? error.message : String(error);
    this.logger.warn(`Redis unavailable, falling back to direct logic: ${message}`);
  }
}
