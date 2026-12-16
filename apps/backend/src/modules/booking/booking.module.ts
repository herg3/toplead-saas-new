/**
 * 文件路径: src/modules/booking/booking.module.ts
 * 功能: 预约管理模块
 */

import { Module } from '@nestjs/common';
import { BookingController } from './booking.controller';
import { BookingService } from './booking.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { SettingsModule } from '../settings/settings.module';
import { ScheduleNotificationModule } from '../schedule-notification/schedule-notification.module';
import { TrainingRecordModule } from '../training-record/training-record.module';
import { CouponModule } from '../coupon/coupon.module';
import { EntitlementModule } from '../entitlement/entitlement.module';

@Module({
  imports: [PrismaModule, SettingsModule, ScheduleNotificationModule, TrainingRecordModule, CouponModule, EntitlementModule],
  controllers: [BookingController],
  providers: [BookingService],
  exports: [BookingService],
})
export class BookingModule {}
