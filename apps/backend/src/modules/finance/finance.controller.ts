/**
 * 文件路径: src/modules/finance/finance.controller.ts
 * 功能: 财务报表控制器
 */

import { Controller, Get, Query, ParseIntPipe, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { FinanceService } from './finance.service';
import { OwnerAuthGuard } from '../../common/guards/owner-auth.guard';
import { TenantId } from '../../common/decorators/tenant.decorator';

@ApiTags('财务报表')
@ApiBearerAuth()
@UseGuards(OwnerAuthGuard)
@Controller('finance')
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Get('stats')
  @ApiOperation({ summary: '获取财务统计概览' })
  async getStats(
    @TenantId() tenantId: number,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string
  ) {
    return this.financeService.getStats(tenantId, startDate, endDate);
  }

  @Get('revenue-trend')
  @ApiOperation({ summary: '获取收入趋势' })
  async getRevenueTrend(
    @TenantId() tenantId: number,
    @Query('period') period?: 'day' | 'week' | 'month',
    @Query('count', new ParseIntPipe({ optional: true })) count?: number
  ) {
    return this.financeService.getRevenueTrend(tenantId, period || 'day', count || 7);
  }

  @Get('revenue-by-category')
  @ApiOperation({ summary: '获取收入分类统计' })
  async getRevenueByCategory(
    @TenantId() tenantId: number,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string
  ) {
    return this.financeService.getRevenueByCategory(tenantId, startDate, endDate);
  }

  @Get('coach-earnings')
  @ApiOperation({ summary: '获取教练收入明细' })
  async getCoachEarnings(
    @TenantId() tenantId: number,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string
  ) {
    return this.financeService.getCoachEarnings(tenantId, startDate, endDate);
  }

  @Get('refund-records')
  @ApiOperation({ summary: '获取退款记录' })
  async getRefundRecords(
    @TenantId() tenantId: number,
    @Query('page', new ParseIntPipe({ optional: true })) page?: number,
    @Query('pageSize', new ParseIntPipe({ optional: true })) pageSize?: number
  ) {
    return this.financeService.getRefundRecords(tenantId, page || 1, pageSize || 20);
  }

  @Get('export')
  @ApiOperation({ summary: '导出财务报表' })
  async exportReport(
    @TenantId() tenantId: number,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string
  ) {
    return this.financeService.exportReport(tenantId, startDate, endDate);
  }
}
