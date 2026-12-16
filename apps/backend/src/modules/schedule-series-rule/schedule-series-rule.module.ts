import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { ScheduleNotificationModule } from '../schedule-notification/schedule-notification.module';
import { SchedulePolicyModule } from '../schedule-policy/schedule-policy.module';
import { ScheduleSeriesRuleController } from './schedule-series-rule.controller';
import { ScheduleSeriesRuleService } from './schedule-series-rule.service';

@Module({
  imports: [PrismaModule, SchedulePolicyModule, ScheduleNotificationModule],
  controllers: [ScheduleSeriesRuleController],
  providers: [ScheduleSeriesRuleService],
  exports: [ScheduleSeriesRuleService],
})
export class ScheduleSeriesRuleModule {}
