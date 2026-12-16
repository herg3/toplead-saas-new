/**
 * 文件路径: src/modules/dashboard/dashboard.controller.ts
 * 功能: 数据概览控制器
 */

import { Controller, Get, Query, ParseIntPipe, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { DashboardService } from './dashboard.service';
import { OwnerAuthGuard } from '../../common/guards/owner-auth.guard';
import { TenantId } from '../../common/decorators/tenant.decorator';

@ApiTags('数据概览')
@ApiBearerAuth()
@UseGuards(OwnerAuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('today-stats')
  @ApiOperation({ summary: '获取今日统计数据' })
  async getTodayStats(@TenantId() tenantId: number) {
    return this.dashboardService.getTodayStats(tenantId);
  }

  @Get('week-trend')
  @ApiOperation({ summary: '获取本周趋势数据' })
  async getWeekTrend(@TenantId() tenantId: number) {
    return this.dashboardService.getWeekTrend(tenantId);
  }

  @Get('recent-bookings')
  @ApiOperation({ summary: '获取最新预约' })
  async getRecentBookings(
    @TenantId() tenantId: number,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number
  ) {
    return this.dashboardService.getRecentBookings(tenantId, limit || 10);
  }

  @Get('expiring-cards')
  @ApiOperation({ summary: '获取即将到期会员卡' })
  async getExpiringCards(
    @TenantId() tenantId: number,
    @Query('days', new ParseIntPipe({ optional: true })) days?: number,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number
  ) {
    return this.dashboardService.getExpiringCards(tenantId, days || 7, limit || 10);
  }

  @Get('coach-ranking')
  @ApiOperation({ summary: '获取教练课时排行' })
  async getCoachRanking(
    @TenantId() tenantId: number,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number
  ) {
    return this.dashboardService.getCoachRanking(tenantId, limit || 5);
  }

  @Get('popular-courses')
  @ApiOperation({ summary: '获取热门课程' })
  async getPopularCourses(
    @TenantId() tenantId: number,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number
  ) {
    return this.dashboardService.getPopularCourses(tenantId, limit || 5);
  }

  @Get('pending-tasks')
  @ApiOperation({ summary: '获取待处理事项' })
  async getPendingTasks(@TenantId() tenantId: number) {
    return this.dashboardService.getPendingTasks(tenantId);
  }

  @Get('monthly-overview')
  @ApiOperation({ summary: '获取月度统计概览' })
  async getMonthlyOverview(@TenantId() tenantId: number) {
    return this.dashboardService.getMonthlyOverview(tenantId);
  }
}
