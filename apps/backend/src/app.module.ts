/**
 * 文件路径: src/app.module.ts
 * 功能: 应用根模块
 */

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE, APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { RedisModule } from './common/redis/redis.module';

// 模块
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { ThemeModule } from './modules/theme/theme.module';
import { MemberModule } from './modules/member/member.module';
import { CourseModule } from './modules/course/course.module';
import { CoachModule } from './modules/coach/coach.module';
import { BookingModule } from './modules/booking/booking.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { FinanceModule } from './modules/finance/finance.module';
import { SettingsModule } from './modules/settings/settings.module';
import { UploadModule } from './modules/upload/upload.module';
import { HealthModule } from './modules/health/health.module';
import { ServiceModule } from './modules/service/service.module';
import { StoreModule } from './modules/store/store.module';
import { EntitlementModule } from './modules/entitlement/entitlement.module';
import { JobsModule } from './jobs/jobs.module';
import { PlatformModule } from './modules/platform/platform.module';
import { CouponModule } from './modules/coupon/coupon.module';
import { FeedbackModule } from './modules/feedback/feedback.module';
import { ActivityModule } from './modules/activity/activity.module';
import { TrainingRecordModule } from './modules/training-record/training-record.module';
import { TrainingPlanModule } from './modules/training-plan/training-plan.module';
import { CustomerModule } from './modules/customer/customer.module';
import { ScheduleResourceModule } from './modules/schedule-resource/schedule-resource.module';
import { ScheduleNotificationModule } from './modules/schedule-notification/schedule-notification.module';
import { ScheduleSeriesRuleModule } from './modules/schedule-series-rule/schedule-series-rule.module';

// 全局组件
import { ValidationPipe } from './common/pipes/validation.pipe';
import { HttpExceptionFilter, AllExceptionsFilter } from './common/filters/http-exception.filter';
import { TenantInterceptor } from './common/interceptors/tenant.interceptor';
import { validateEnv } from './config/env.validation';

@Module({
  imports: [
    // 配置模块
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      validate: validateEnv,
    }),

    // 限流模块
    ThrottlerModule.forRoot([
      {
        ttl: 60000, // 60 秒
        limit: 100, // 最多 100 个请求
      },
    ]),

    ScheduleModule.forRoot(),

    // 业务模块
    RedisModule,
    PrismaModule,
    AuthModule,
    ThemeModule,
    MemberModule,
    CourseModule,
    CoachModule,
    BookingModule,
    DashboardModule,
    FinanceModule,
    SettingsModule,
    UploadModule,
    HealthModule,
    ServiceModule,
    StoreModule,
    EntitlementModule,
    JobsModule,
    PlatformModule,
    CouponModule,
    FeedbackModule,
    ActivityModule,
    TrainingRecordModule,
    TrainingPlanModule,
    CustomerModule,
    ScheduleResourceModule,
    ScheduleNotificationModule,
    ScheduleSeriesRuleModule,
  ],
  providers: [
    // 全局验证管道
    {
      provide: APP_PIPE,
      useClass: ValidationPipe,
    },
    // 全局异常过滤器
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
    // 全局拦截器
    {
      provide: APP_INTERCEPTOR,
      useClass: TenantInterceptor,
    },
    // 全局限流守卫
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}

