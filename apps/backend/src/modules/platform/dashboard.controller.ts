/**
 * 文件路径: src/modules/platform/dashboard.controller.ts
 * 功能: 平台概览控制器
 */

import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PlatformAuthGuard } from '../../common/guards/platform-auth.guard';
import { PlatformDashboardService } from './dashboard.service';

@ApiTags('P端-平台概览')
@ApiBearerAuth()
@UseGuards(PlatformAuthGuard)
@Controller('platform/dashboard')
export class PlatformDashboardController {
  constructor(private readonly dashboardService: PlatformDashboardService) {}

  @Get('overview')
  @ApiOperation({ summary: '获取平台概览数据' })
  async getOverview() {
    return this.dashboardService.getOverview();
  }

  @Get('tenant-growth')
  @ApiOperation({ summary: '获取商户增长趋势' })
  async getTenantGrowthTrend() {
    return this.dashboardService.getTenantGrowthTrend();
  }

  @Get('revenue-stats')
  @ApiOperation({ summary: '获取收入统计' })
  async getRevenueStats() {
    return this.dashboardService.getRevenueStats();
  }

  @Get('pending-tasks')
  @ApiOperation({ summary: '获取待办事项' })
  async getPendingTasks() {
    return this.dashboardService.getPendingTasks();
  }

  @Get('tenant-ranking')
  @ApiOperation({ summary: '获取商户排行榜' })
  async getTenantRanking(
    @Query('type') type?: 'booking' | 'revenue' | 'user',
    @Query('limit') limit?: number
  ) {
    return this.dashboardService.getTenantRanking(type, limit);
  }
}
