import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { SettingsModule } from '../settings/settings.module';
import { SchedulePolicyService } from './schedule-policy.service';

@Module({
  imports: [PrismaModule, SettingsModule],
  providers: [SchedulePolicyService],
  exports: [SchedulePolicyService],
})
export class SchedulePolicyModule {}
