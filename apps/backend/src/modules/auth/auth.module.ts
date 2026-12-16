/**
 * 文件路径: src/modules/auth/auth.module.ts
 * 功能: 认证模块
 * 重要: JWT_SECRET 必须与 jwt.strategy.ts 和 platform.module.ts 保持一致
 */

import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './strategy/jwt.strategy';
import { WechatClient } from './wechat.client';
import { PrismaModule } from '../../prisma/prisma.module';
import { UploadModule } from '../upload/upload.module';

@Module({
  imports: [
    PrismaModule,
    UploadModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    ConfigModule,
    // 使用统一的 JWT_SECRET
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: configService.get('JWT_EXPIRES_IN', '7d') },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, WechatClient],
  exports: [AuthService, JwtModule, JwtStrategy],
})
export class AuthModule {}
