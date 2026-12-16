import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { ScheduleResourceController } from './schedule-resource.controller';
import { ScheduleResourceService } from './schedule-resource.service';

@Module({
  imports: [PrismaModule],
  controllers: [ScheduleResourceController],
  providers: [ScheduleResourceService],
  exports: [ScheduleResourceService],
})
export class ScheduleResourceModule {}
