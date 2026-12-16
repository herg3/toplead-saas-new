/**
 * 文件路径: src/prisma/prisma.service.ts
 * 功能: Prisma 数据库服务（带租户隔离查询扩展）
 */

import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { tenantIsolationExtension } from './tenant.extension';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  /** 原始 client（不带租户扩展）：平台跨租户 / 系统任务显式使用 */
  declare readonly $raw: PrismaClient;

  constructor() {
    super({
      log: [
        { emit: 'event', level: 'query' },
        { emit: 'stdout', level: 'info' },
        { emit: 'stdout', level: 'warn' },
        { emit: 'stdout', level: 'error' },
      ],
    });

    // 所有模型查询走租户隔离扩展（三层隔离的第三层）
    const extended = this.$extends(tenantIsolationExtension);

    // $extends 返回的是新对象，把 Nest 生命周期方法与 $raw 挂回去
    (extended as unknown as Record<string, unknown>).$raw = this;
    (extended as unknown as Record<string, unknown>).onModuleInit =
      PrismaService.prototype.onModuleInit.bind(this);
    (extended as unknown as Record<string, unknown>).onModuleDestroy =
      PrismaService.prototype.onModuleDestroy.bind(this);
    (extended as unknown as Record<string, unknown>).cleanDatabase =
      PrismaService.prototype.cleanDatabase.bind(this);

    return extended as unknown as PrismaService;
  }

  async onModuleInit() {
    await this.$connect();
    this.logger.log('Database connected');

    // 开发环境打印查询日志
    if (process.env.NODE_ENV === 'development') {
      // @ts-ignore
      this.$on('query', (e: any) => {
        this.logger.debug(`Query: ${e.query}`);
        this.logger.debug(`Duration: ${e.duration}ms`);
      });
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.log('Database disconnected');
  }

  /**
   * 清理数据库（仅用于测试）
   */
  async cleanDatabase() {
    if (process.env.NODE_ENV !== 'test') {
      throw new Error('cleanDatabase only allowed in test environment');
    }

    const models = Reflect.ownKeys(this).filter(
      (key) => typeof key === 'string' && !key.startsWith('_') && !key.startsWith('$'),
    );

    for (const model of models) {
      try {
        // @ts-ignore
        await this[model].deleteMany();
      } catch (error) {
        // 忽略错误
      }
    }
  }
}
