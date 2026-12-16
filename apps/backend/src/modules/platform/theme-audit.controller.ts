/**
 * 文件路径: src/modules/platform/theme-audit.controller.ts
 * 功能: 主题审核控制器
 */

import { Controller, Get, Put, Param, Query, Body, UseGuards, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PlatformAuthGuard } from '../../common/guards/platform-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ThemeAuditService } from './theme-audit.service';
import { QueryThemeAuditDto, AuditThemeDto, BatchAuditThemeDto } from './dto';

@ApiTags('P端-主题审核')
@ApiBearerAuth()
@UseGuards(PlatformAuthGuard)
@Controller('platform/theme-audit')
export class ThemeAuditController {
  constructor(private readonly themeAuditService: ThemeAuditService) {}

  @Get()
  @ApiOperation({ summary: '获取审核列表' })
  async findAll(@Query() query: QueryThemeAuditDto) {
    return this.themeAuditService.findAll(query);
  }

  @Get('pending-count')
  @ApiOperation({ summary: '获取待审核数量' })
  async getPendingCount() {
    return this.themeAuditService.getPendingCount();
  }

  @Get(':id')
  @ApiOperation({ summary: '获取审核详情' })
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return this.themeAuditService.findOne(id);
  }

  @Put(':id/audit')
  @ApiOperation({ summary: '审核主题变更' })
  async audit(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AuditThemeDto,
    @CurrentUser('id') operatorId: number
  ) {
    return this.themeAuditService.audit(id, dto, operatorId);
  }

  @Put(':id/approve')
  @ApiOperation({ summary: '通过主题/素材审核' })
  async approve(@Param('id', ParseIntPipe) id: number, @CurrentUser('id') operatorId: number) {
    return this.themeAuditService.audit(id, { status: 'APPROVED' }, operatorId);
  }

  @Put(':id/reject')
  @ApiOperation({ summary: '拒绝主题/素材审核' })
  async reject(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { reason?: string; rejectReason?: string },
    @CurrentUser('id') operatorId: number
  ) {
    return this.themeAuditService.audit(
      id,
      { status: 'REJECTED', rejectReason: body.rejectReason || body.reason },
      operatorId,
    );
  }

  @Put('batch-audit')
  @ApiOperation({ summary: '批量审核' })
  async batchAudit(@Body() dto: BatchAuditThemeDto, @CurrentUser('id') operatorId: number) {
    return this.themeAuditService.batchAudit(dto, operatorId);
  }
}
