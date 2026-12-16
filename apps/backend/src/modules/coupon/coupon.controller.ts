/**
 * 优惠券控制器
 */
import {
  Controller, Get, Post, Put, Delete,
  Body, Param, Query, UseGuards, ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { CouponService } from './coupon.service';
import { OwnerAuthGuard } from '../../common/guards/owner-auth.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import {
  BatchIssueCouponDto,
  CouponRuleDto,
  IssueCouponDto,
  ToggleCouponRuleDto,
  UpdateCouponRuleDto,
} from './dto/coupon.dto';

@ApiTags('优惠券')
@ApiBearerAuth()
@Controller('coupon')
export class CouponController {
  constructor(private readonly couponService: CouponService) {}

  // ==================== B端 - 规则管理 ====================

  @Get('rules')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: '获取优惠券规则列表' })
  getRules(@TenantId() tenantId: number) {
    return this.couponService.getRules(tenantId);
  }

  @Post('rules')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: '创建优惠券规则' })
  createRule(@TenantId() tenantId: number, @Body() body: CouponRuleDto) {
    return this.couponService.createRule(tenantId, body);
  }

  @Put('rules/:id')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: '更新优惠券规则' })
  updateRule(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateCouponRuleDto,
  ) {
    return this.couponService.updateRule(tenantId, id, body);
  }

  @Delete('rules/:id')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: '删除优惠券规则' })
  deleteRule(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.couponService.deleteRule(tenantId, id);
  }

  @Put('rules/:id/toggle')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: '启用/禁用规则' })
  toggleRule(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: ToggleCouponRuleDto,
  ) {
    return this.couponService.toggleRule(tenantId, id, body.isEnabled);
  }

  // ==================== B端 - 优惠券发放 ====================

  @Post('issue')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: '手动发放优惠券给单个用户' })
  issueCoupon(@TenantId() tenantId: number, @Body() body: IssueCouponDto) {
    return this.couponService.issueCoupon(tenantId, body);
  }

  @Post('issue/batch')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: '批量发放优惠券' })
  batchIssueCoupon(@TenantId() tenantId: number, @Body() body: BatchIssueCouponDto) {
    return this.couponService.batchIssueCoupon(tenantId, body);
  }

  @Get('list')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: '查看所有优惠券（B端）' })
  getCoupons(
    @TenantId() tenantId: number,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('userId') userId?: string,
    @Query('status') status?: string,
    @Query('keyword') keyword?: string,
  ) {
    return this.couponService.getCoupons(tenantId, {
      page: page ? +page : 1,
      pageSize: pageSize ? +pageSize : 20,
      userId: userId ? +userId : undefined,
      status: status !== undefined ? +status : undefined,
      keyword,
    });
  }

  // ==================== B端 - 积分管理 ====================

  // ==================== C端 - 用户查询 ====================

  @Get('my')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '查询我的优惠券（C端）' })
  getMyCoupons(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query('status') status?: string,
  ) {
    return this.couponService.getMyCoupons(
      tenantId,
      userId,
      status !== undefined ? +status : undefined,
    );
  }

}
