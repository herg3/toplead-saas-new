/**
 * 文件路径: src/prisma/prisma.module.ts
 * 功能: Prisma 模块
 */

import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/**
 * Prisma 模块
 * 使用 @Global() 装饰器使其在整个应用中可用
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}


