/**
 * 文件路径: src/modules/course/course.module.ts
 * 功能: 课程管理模块
 */

import { Module } from '@nestjs/common';
import { CourseController } from './course.controller';
import { CourseService } from './course.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { SchedulePolicyModule } from '../schedule-policy/schedule-policy.module';
import { ScheduleNotificationModule } from '../schedule-notification/schedule-notification.module';
import { ScheduleSeriesRuleModule } from '../schedule-series-rule/schedule-series-rule.module';
import { UploadModule } from '../upload/upload.module';

@Module({
  imports: [
    PrismaModule,
    SchedulePolicyModule,
    ScheduleNotificationModule,
    ScheduleSeriesRuleModule,
    UploadModule,
  ],
  controllers: [CourseController],
  providers: [CourseService],
  exports: [CourseService],
})
export class CourseModule {}
