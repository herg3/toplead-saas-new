import { Module } from '@nestjs/common';
import { CouponModule } from '../coupon/coupon.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { MallController, MallPublicController, MallUserController } from './mall.controller';
import { MallService } from './mall.service';

@Module({
  imports: [PrismaModule, CouponModule],
  controllers: [MallController, MallPublicController, MallUserController],
  providers: [MallService],
  exports: [MallService],
})
export class MallModule {}
