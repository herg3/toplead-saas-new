/**
 * 文件路径: src/modules/settings/settings.controller.ts
 * 功能: 店铺设置控制器
 */

import { Controller, Get, Put, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SettingsService } from './settings.service';
import { OwnerAuthGuard } from '../../common/guards/owner-auth.guard';
import { TenantId } from '../../common/decorators/tenant.decorator';
import {
  UpdateBookingRulesDto,
  UpdateBusinessHoursDto,
  UpdateNotificationSettingsDto,
  UpdateTenantInfoDto,
} from './dto/settings.dto';

@ApiTags('店铺设置')
@ApiBearerAuth()
@UseGuards(OwnerAuthGuard)
@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  @ApiOperation({ summary: '获取所有设置' })
  async getAllSettings(@TenantId() tenantId: number) {
    return this.settingsService.getAllSettings(tenantId);
  }

  @Get('tenant')
  @ApiOperation({ summary: '获取店铺基本信息' })
  async getTenantInfo(@TenantId() tenantId: number) {
    return this.settingsService.getTenantInfo(tenantId);
  }

  @Put('tenant')
  @ApiOperation({ summary: '更新店铺基本信息' })
  async updateTenantInfo(@TenantId() tenantId: number, @Body() data: UpdateTenantInfoDto) {
    return this.settingsService.updateTenantInfo(tenantId, data);
  }

  @Get('booking-rules')
  @ApiOperation({ summary: '获取预约规则' })
  async getBookingRules(@TenantId() tenantId: number) {
    return this.settingsService.getBookingRules(tenantId);
  }

  @Put('booking-rules')
  @ApiOperation({ summary: '更新预约规则' })
  async updateBookingRules(@TenantId() tenantId: number, @Body() rules: UpdateBookingRulesDto) {
    return this.settingsService.updateBookingRules(tenantId, rules);
  }

  @Get('notification')
  @ApiOperation({ summary: '获取通知设置' })
  async getNotificationSettings(@TenantId() tenantId: number) {
    return this.settingsService.getNotificationSettings(tenantId);
  }

  @Put('notification')
  @ApiOperation({ summary: '更新通知设置' })
  async updateNotificationSettings(
    @TenantId() tenantId: number,
    @Body() settings: UpdateNotificationSettingsDto,
  ) {
    return this.settingsService.updateNotificationSettings(tenantId, settings);
  }

  @Get('business-hours')
  @ApiOperation({ summary: '获取营业时间' })
  async getBusinessHours(@TenantId() tenantId: number) {
    return this.settingsService.getBusinessHours(tenantId);
  }

  @Put('business-hours')
  @ApiOperation({ summary: '更新营业时间' })
  async updateBusinessHours(@TenantId() tenantId: number, @Body() hours: UpdateBusinessHoursDto) {
    return this.settingsService.updateBusinessHours(tenantId, hours);
  }
}
