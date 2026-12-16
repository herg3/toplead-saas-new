import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { UploadModule } from '../upload/upload.module';
import { TrainingPlanCoachController, TrainingPlanUserController } from './training-plan.controller';
import { TrainingPlanService } from './training-plan.service';

@Module({
  imports: [PrismaModule, UploadModule],
  controllers: [TrainingPlanUserController, TrainingPlanCoachController],
  providers: [TrainingPlanService],
})
export class TrainingPlanModule {}
