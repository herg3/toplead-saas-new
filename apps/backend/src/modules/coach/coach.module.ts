/**
 * 文件路径: src/modules/coach/coach.module.ts
 * 功能: 教练管理模块
 */

import { Module } from '@nestjs/common';
import { CoachController } from './coach.controller';
import { CoachService } from './coach.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { SchedulePolicyModule } from '../schedule-policy/schedule-policy.module';
import { CourseModule } from '../course/course.module';
import { UploadModule } from '../upload/upload.module';

@Module({
  imports: [PrismaModule, SchedulePolicyModule, CourseModule, UploadModule],
  controllers: [CoachController],
  providers: [CoachService],
  exports: [CoachService],
})
export class CoachModule {}
