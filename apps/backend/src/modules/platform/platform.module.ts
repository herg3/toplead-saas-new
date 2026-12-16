/**
 * 文件路径: src/modules/platform/platform.module.ts
 * 功能: P端平台管理模块
 * 重要: JWT_SECRET 必须与 jwt.strategy.ts 和 auth.module.ts 保持一致
 */

import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PrismaModule } from '../../prisma/prisma.module';
import { PlatformAuthController } from './auth.controller';
import { TenantController, TenantPublicController } from './tenant.controller';
import { TenantService } from './tenant.service';
import { ThemeAuditController } from './theme-audit.controller';
import { ThemeAuditService } from './theme-audit.service';
import { SubscriptionController } from './subscription.controller';
import { SubscriptionService } from './subscription.service';
import { PlatformDashboardController } from './dashboard.controller';
import { PlatformDashboardService } from './dashboard.service';
import { AuditLogController } from './audit-log.controller';
import { AuditLogService } from './audit-log.service';
import { PlatformFinanceController } from './finance.controller';
import { PlatformFinanceService } from './finance.service';
import { PlatformUserController } from './user.controller';
import { PlatformUserService } from './user.service';
import { PlatformDigitalAssetsController } from './digital-assets.controller';
import { PlatformDigitalAssetsService } from './digital-assets.service';
import { AgreementPublicController, PlatformAgreementController } from './agreement.controller';
import { PlatformAgreementService } from './agreement.service';
import { WechatSecurityService } from '../../common/services/wechat-security.service';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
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
  controllers: [
    PlatformAuthController,
    TenantController,
    TenantPublicController,
    ThemeAuditController,
    SubscriptionController,
    PlatformDashboardController,
    AuditLogController,
    PlatformFinanceController,
    PlatformUserController,
    PlatformDigitalAssetsController,
    AgreementPublicController,
    PlatformAgreementController,
  ],
  providers: [
    TenantService,
    ThemeAuditService,
    SubscriptionService,
    PlatformDashboardService,
    AuditLogService,
    PlatformFinanceService,
    PlatformUserService,
    PlatformDigitalAssetsService,
    PlatformAgreementService,
    WechatSecurityService,
  ],
  exports: [AuditLogService],
})
export class PlatformModule {}
