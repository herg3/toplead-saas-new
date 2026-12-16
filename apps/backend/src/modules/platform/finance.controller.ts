/**
 * 文件路径: src/modules/platform/finance.controller.ts
 * 功能: 平台财务控制器
 */

import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PlatformAuthGuard } from '../../common/guards/platform-auth.guard';
import { PlatformFinanceService } from './finance.service';
import { QueryPlatformFinanceDto } from './dto';

@ApiTags('P端-平台财务')
@ApiBearerAuth()
@UseGuards(PlatformAuthGuard)
@Controller('platform/finance')
export class PlatformFinanceController {
  constructor(private readonly financeService: PlatformFinanceService) {}

  @Get()
  @ApiOperation({ summary: '获取财务记录列表' })
  async findAll(@Query() query: QueryPlatformFinanceDto) {
    return this.financeService.findAll(query);
  }

  @Get('stats')
  @ApiOperation({ summary: '获取财务统计' })
  async getStats(@Query('startDate') startDate?: string, @Query('endDate') endDate?: string) {
    return this.financeService.getStats(startDate, endDate);
  }

  @Get('monthly')
  @ApiOperation({ summary: '获取月度统计' })
  async getMonthlyStats(@Query('months') months?: number) {
    return this.financeService.getMonthlyStats(months);
  }

  @Get('settlements')
  @ApiOperation({ summary: '获取商户结算记录' })
  async getTenantSettlements(
    @Query('tenantId') tenantId?: number,
    @Query('page') page?: number,
    @Query('pageSize') pageSize?: number
  ) {
    return this.financeService.getTenantSettlements(tenantId, page, pageSize);
  }
}
