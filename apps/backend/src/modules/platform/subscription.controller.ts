/**
 * 文件路径: src/modules/platform/subscription.controller.ts
 * 功能: 订阅套餐管理控制器
 */

import { Controller, Get, Post, Put, Delete, Param, Query, Body, UseGuards, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PlatformAuthGuard } from '../../common/guards/platform-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { SubscriptionService } from './subscription.service';
import {
  QuerySubscriptionPlanDto,
  CreateSubscriptionPlanDto,
  UpdateSubscriptionPlanDto,
  QueryTenantSubscriptionDto,
  CreateTenantSubscriptionDto,
} from './dto';

@ApiTags('P端-订阅管理')
@ApiBearerAuth()
@UseGuards(PlatformAuthGuard)
@Controller('platform/subscription')
export class SubscriptionController {
  constructor(private readonly subscriptionService: SubscriptionService) {}

  // ==================== 套餐管理 ====================

  @Get('plans')
  @ApiOperation({ summary: '获取套餐列表' })
  async findAllPlans(@Query() query: QuerySubscriptionPlanDto) {
    return this.subscriptionService.findAllPlans(query);
  }

  @Get('plans/:id')
  @ApiOperation({ summary: '获取套餐详情' })
  async findOnePlan(@Param('id', ParseIntPipe) id: number) {
    return this.subscriptionService.findOnePlan(id);
  }

  @Post('plans')
  @ApiOperation({ summary: '创建套餐' })
  async createPlan(@Body() dto: CreateSubscriptionPlanDto) {
    return this.subscriptionService.createPlan(dto);
  }

  @Put('plans/:id')
  @ApiOperation({ summary: '更新套餐' })
  async updatePlan(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateSubscriptionPlanDto) {
    return this.subscriptionService.updatePlan(id, dto);
  }

  @Delete('plans/:id')
  @ApiOperation({ summary: '删除套餐' })
  async deletePlan(@Param('id', ParseIntPipe) id: number) {
    return this.subscriptionService.deletePlan(id);
  }

  // ==================== 商户订阅管理 ====================

  @Get('records')
  @ApiOperation({ summary: '获取订阅记录列表' })
  async findAllSubscriptions(@Query() query: QueryTenantSubscriptionDto) {
    return this.subscriptionService.findAllSubscriptions(query);
  }

  @Post('records')
  @ApiOperation({ summary: '创建订阅(续费/升级)' })
  async createSubscription(@Body() dto: CreateTenantSubscriptionDto, @CurrentUser('id') operatorId: number) {
    return this.subscriptionService.createSubscription(dto, operatorId);
  }

  @Get('expiring')
  @ApiOperation({ summary: '获取即将到期商户' })
  async getExpiringTenants(@Query('days') days?: number) {
    return this.subscriptionService.getExpiringTenants(days || 7);
  }

  @Get('stats')
  @ApiOperation({ summary: '获取订阅统计' })
  async getSubscriptionStats() {
    return this.subscriptionService.getSubscriptionStats();
  }
}
