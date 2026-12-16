/**
 * 文件路径: src/modules/platform/audit-log.controller.ts
 * 功能: 审计日志控制器
 */

import { Controller, Get, Param, Query, UseGuards, ParseIntPipe, Res } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Response } from 'express';
import { PlatformAuthGuard } from '../../common/guards/platform-auth.guard';
import { AuditLogService } from './audit-log.service';
import { QueryAuditLogDto } from './dto';

@ApiTags('P端-审计日志')
@ApiBearerAuth()
@UseGuards(PlatformAuthGuard)
@Controller('platform/audit-log')
export class AuditLogController {
  constructor(private readonly auditLogService: AuditLogService) {}

  @Get()
  @ApiOperation({ summary: '获取审计日志列表' })
  async findAll(@Query() query: QueryAuditLogDto) {
    return this.auditLogService.findAll(query);
  }

  @Get('actions')
  @ApiOperation({ summary: '获取操作类型列表' })
  async getActionTypes() {
    return this.auditLogService.getActionTypes();
  }

  @Get('modules')
  @ApiOperation({ summary: '获取模块列表' })
  async getModules() {
    return this.auditLogService.getModules();
  }

  @Get('export')
  @ApiOperation({ summary: '导出日志' })
  async exportLogs(@Query() query: QueryAuditLogDto, @Res() res: Response) {
    const data = await this.auditLogService.exportLogs(query);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename=audit-logs.json');
    return res.json(data);
  }

  @Get(':id')
  @ApiOperation({ summary: '获取日志详情' })
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return this.auditLogService.findOne(id);
  }
}
