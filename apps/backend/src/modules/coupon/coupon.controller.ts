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
  AdjustPointsDto,
  BatchIssueCouponDto,
  CouponRuleDto,
  IssueCouponDto,
  QueryPointRecordsDto,
  QueryPointRedeemItemsDto,
  RedeemPointItemDto,
  ToggleCouponRuleDto,
  UpdateCouponRuleDto,
  UpdatePointRewardRuleDto,
  UpsertPointRedeemItemDto,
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

  @Post('points/adjust')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: '手动调整用户积分' })
  adjustPoints(
    @TenantId() tenantId: number,
    @Body() body: AdjustPointsDto,
  ) {
    return this.couponService.addPoints(
      tenantId,
      body.userId,
      body.points,
      'admin_adjust',
      body.description,
    );
  }

  // ==================== C端 - 用户查询 ====================

  @Get('points/stats')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: 'Get point operation stats' })
  getPointStats(@TenantId() tenantId: number) {
    return this.couponService.getPointStats(tenantId);
  }

  @Get('points/rules')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: 'Get point reward rules' })
  getPointRewardRules(@TenantId() tenantId: number) {
    return this.couponService.getPointRewardRules(tenantId);
  }

  @Put('points/rules/:eventType')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: 'Update point reward rule' })
  updatePointRewardRule(
    @TenantId() tenantId: number,
    @Param('eventType') eventType: string,
    @Body() body: UpdatePointRewardRuleDto,
  ) {
    return this.couponService.updatePointRewardRule(tenantId, eventType, body);
  }

  @Put('points/rules/:eventType/toggle')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: 'Enable or disable point reward rule' })
  togglePointRewardRule(
    @TenantId() tenantId: number,
    @Param('eventType') eventType: string,
    @Body() body: ToggleCouponRuleDto,
  ) {
    return this.couponService.togglePointRewardRule(tenantId, eventType, body.isEnabled);
  }

  @Get('points/records')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: 'Get tenant point records' })
  getOwnerPointRecords(@TenantId() tenantId: number, @Query() query: QueryPointRecordsDto) {
    return this.couponService.getOwnerPointRecords(tenantId, query);
  }

  @Get('points/reports')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: 'Get point source and redemption reports' })
  getPointReports(@TenantId() tenantId: number) {
    return this.couponService.getPointReports(tenantId);
  }

  @Get('points/redeem-items')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: 'Get point redeem items' })
  getOwnerPointRedeemItems(@TenantId() tenantId: number, @Query() query: QueryPointRedeemItemsDto) {
    return this.couponService.getOwnerPointRedeemItems(tenantId, query);
  }

  @Post('points/redeem-items')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: 'Create point redeem item' })
  createPointRedeemItem(@TenantId() tenantId: number, @Body() body: UpsertPointRedeemItemDto) {
    return this.couponService.createPointRedeemItem(tenantId, body);
  }

  @Put('points/redeem-items/:id')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: 'Update point redeem item' })
  updatePointRedeemItem(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpsertPointRedeemItemDto,
  ) {
    return this.couponService.updatePointRedeemItem(tenantId, id, body);
  }

  @Put('points/redeem-items/:id/toggle')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: 'Enable or disable point redeem item' })
  togglePointRedeemItem(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { status: number },
  ) {
    return this.couponService.togglePointRedeemItem(tenantId, id, Number(body.status));
  }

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

  @Get('redeem-rules')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '查询可兑换的积分规则（C端）' })
  getRedeemRules(@TenantId() tenantId: number) {
    return this.couponService.getRedeemRules(tenantId);
  }

  @Post('redeem/:id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '使用积分兑换优惠券（C端）' })
  redeemRule(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.couponService.redeemRule(tenantId, userId, id);
  }

  @Get('my/points')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '查询我的积分（C端）' })
  async getMyPoints(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.couponService.getPointRecords(
      tenantId,
      userId,
      page ? +page : 1,
      pageSize ? +pageSize : 20,
    );
  }

  @Post('my/check-in')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Daily point check-in' })
  dailyCheckIn(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
  ) {
    return this.couponService.dailyCheckIn(tenantId, userId);
  }

  @Get('my/tasks')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get current user point tasks' })
  getMyPointTasks(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
  ) {
    return this.couponService.getMyPointTasks(tenantId, userId);
  }

  @Get('my/redeem-items')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get current user point redeem items' })
  getMyPointRedeemItems(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query() query: QueryPointRedeemItemsDto,
  ) {
    return this.couponService.getMyPointRedeemItems(tenantId, userId, query);
  }

  @Get('my/redeem-orders')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get current user point redeem orders' })
  getMyPointRedeemOrders(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
  ) {
    return this.couponService.getMyPointRedeemOrders(tenantId, userId);
  }

  @Post('my/redeem-items/:id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Redeem point item' })
  redeemPointItem(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: RedeemPointItemDto,
  ) {
    return this.couponService.redeemPointItem(tenantId, userId, id, body);
  }
}
