import { Module } from '@nestjs/common';
import { ScheduleNotificationController } from './schedule-notification.controller';
import { ScheduleNotificationService } from './schedule-notification.service';

@Module({
  controllers: [ScheduleNotificationController],
  providers: [ScheduleNotificationService],
  exports: [ScheduleNotificationService],
})
export class ScheduleNotificationModule {}
