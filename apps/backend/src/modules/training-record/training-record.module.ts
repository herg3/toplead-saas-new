import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { UploadModule } from '../upload/upload.module';
import {
  TrainingRecordCoachController,
  TrainingRecordOwnerController,
  TrainingRecordUserController,
} from './training-record.controller';
import { TrainingRecordService } from './training-record.service';

@Module({
  imports: [PrismaModule, UploadModule],
  controllers: [TrainingRecordUserController, TrainingRecordCoachController, TrainingRecordOwnerController],
  providers: [TrainingRecordService],
  exports: [TrainingRecordService],
})
export class TrainingRecordModule {}
