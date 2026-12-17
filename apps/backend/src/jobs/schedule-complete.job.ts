import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { runWithTenantContext } from '../common/context/tenant.context';

/** 每 10 分钟：已结束但仍 SCHEDULED 的排课 → COMPLETED（docs\05 §8 课程结束标记） */
@Injectable()
export class ScheduleCompleteJob {
  private readonly logger = new Logger(ScheduleCompleteJob.name);

  constructor(private readonly prisma: PrismaService) {}

  @Cron('*/10 * * * *', { name: 'schedule-complete' })
  async handleScheduleComplete() {
    try {
      const result = await runWithTenantContext(
        { isPlatform: true, role: 'SYSTEM' },
        async () =>
          this.prisma.courseSchedule.updateMany({
            where: { status: 'SCHEDULED', endTime: { lt: new Date() } },
            data: { status: 'COMPLETED' },
          }),
      );
      this.logger.log({ action: 'job.schedule-complete', count: result.count });
      return result;
    } catch (error) {
      this.logger.error(
        { action: 'job.schedule-complete.failed' },
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }
}
