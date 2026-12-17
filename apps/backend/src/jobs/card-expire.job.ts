import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { EntitlementService } from '../modules/entitlement/entitlement.service';

/**
 * 每日 02:00 到期卡清零（docs\05 §8 定时任务：卡到期检查）
 * 宽限期 15 天；超过后清零剩余次数/余额并写 EXPIRE 流水。
 */
@Injectable()
export class CardExpireJob {
  private readonly logger = new Logger(CardExpireJob.name);

  constructor(private readonly entitlementService: EntitlementService) {}

  @Cron('0 2 * * *', { name: 'card-expire' })
  async handleCardExpire() {
    try {
      const result = await this.entitlementService.expireOverdueCards();
      this.logger.log({ action: 'job.card-expire', expired: result.expired });
      return result;
    } catch (error) {
      this.logger.error(
        { action: 'job.card-expire.failed' },
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }
}
