import { Module } from '@nestjs/common';
import { EntitlementModule } from '../modules/entitlement/entitlement.module';
import { BookingModule } from '../modules/booking/booking.module';
import { CardExpireJob } from './card-expire.job';
import { ScheduleCompleteJob } from './schedule-complete.job';
import { NoShowJob } from './no-show.job';

@Module({
  imports: [EntitlementModule, BookingModule],
  providers: [CardExpireJob, ScheduleCompleteJob, NoShowJob],
})
export class JobsModule {}
