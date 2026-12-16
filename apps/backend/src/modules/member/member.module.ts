/**
 * 文件路径: src/modules/member/member.module.ts
 * 功能: 会员管理模块
 */

import { Module } from '@nestjs/common';
import { MemberController } from './member.controller';
import { MemberService } from './member.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { CustomerModule } from '../customer/customer.module';
import { CouponModule } from '../coupon/coupon.module';
import { EntitlementModule } from '../entitlement/entitlement.module';

@Module({
  imports: [PrismaModule, CustomerModule, CouponModule, EntitlementModule],
  controllers: [MemberController],
  providers: [MemberService],
  exports: [MemberService],
})
export class MemberModule {}
