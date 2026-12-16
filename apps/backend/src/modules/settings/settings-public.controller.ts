import { Controller, Get, Query } from '@nestjs/common';
import { AllowPublicTenantQuery } from '../../common/decorators/allow-public-tenant-query.decorator';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SettingsService } from './settings.service';
import { parseRequiredTenantId } from '../../common/utils/tenant-id.util';

@ApiTags('店铺设置-公开')
@Controller('settings/public')
export class SettingsPublicController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get('booking-rules')
  @AllowPublicTenantQuery()
  @ApiOperation({ summary: '获取预约规则(公开)' })
  async getBookingRules(@Query('tenantId') tenantId: string) {
    return this.settingsService.getBookingRules(parseRequiredTenantId(tenantId));
  }
}
