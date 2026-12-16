import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { UploadModule } from '../upload/upload.module';
import { CouponModule } from '../coupon/coupon.module';
import { ActivityOwnerController, ActivityPublicController, ActivityUserController } from './activity.controller';
import { ActivityService } from './activity.service';

@Module({
  imports: [PrismaModule, UploadModule, CouponModule],
  controllers: [ActivityPublicController, ActivityUserController, ActivityOwnerController],
  providers: [ActivityService],
  exports: [ActivityService],
})
export class ActivityModule {}
