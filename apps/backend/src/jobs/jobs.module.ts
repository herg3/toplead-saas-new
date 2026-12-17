import { Module } from '@nestjs/common';
import { EntitlementModule } from '../modules/entitlement/entitlement.module';
import { CardExpireJob } from './card-expire.job';

@Module({
  imports: [EntitlementModule],
  providers: [CardExpireJob],
})
export class JobsModule {}
