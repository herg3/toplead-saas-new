import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { BookingService } from '../modules/booking/booking.service';
import { runWithTenantContext } from '../common/context/tenant.context';

/**
 * 每小时：课程结束 2 小时后仍 CONFIRMED 的预约 → NO_SHOW（docs\05 §8 未签到转 no-show）
 * 逐条调 bookingService.markNoShow，保证走同一状态迁移 + 扣次流水。
 */
@Injectable()
export class NoShowJob {
  private readonly logger = new Logger(NoShowJob.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly bookingService: BookingService,
  ) {}

  @Cron('0 * * * *', { name: 'no-show' })
  async handleNoShow() {
    const deadline = new Date(Date.now() - 2 * 3600 * 1000);

    const candidates = await runWithTenantContext(
      { isPlatform: true, role: 'SYSTEM' },
      async () =>
        this.prisma.booking.findMany({
          where: { status: 'CONFIRMED', schedule: { endTime: { lt: deadline } } },
          select: { id: true, tenantId: true },
        }),
    );

    let marked = 0;
    for (const booking of candidates) {
      try {
        await runWithTenantContext({ isPlatform: true, role: 'SYSTEM' }, async () =>
          this.bookingService.markNoShow(booking.tenantId, booking.id),
        );
        marked += 1;
      } catch (error) {
        this.logger.error(
          { action: 'job.no-show.item-failed', bookingId: booking.id },
          error instanceof Error ? error.stack : undefined,
        );
      }
    }

    this.logger.log({ action: 'job.no-show', marked });
    return { marked };
  }
}
