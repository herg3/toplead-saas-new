/**
 * 文件路径: src/modules/theme/theme.controller.ts
 * 功能: 店铺主题配置控制器
 */

import {
  Controller,
  Get,
  Put,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AllowPublicTenantQuery } from '../../common/decorators/allow-public-tenant-query.decorator';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ThemeService } from './theme.service';
import { OwnerAuthGuard } from '../../common/guards/owner-auth.guard';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { parseRequiredTenantId } from '../../common/utils/tenant-id.util';
import { UpdateThemeDto } from './dto/update-theme.dto';

@ApiTags('店铺主题')
@Controller('theme')
export class ThemeController {
  constructor(private readonly themeService: ThemeService) {}

  /**
   * 公开接口 - 获取店铺主题(小程序用)
   * 不需要登录，通过租户ID获取
   */
  @Get('public')
  @AllowPublicTenantQuery()
  @ApiOperation({ summary: '获取店铺主题(公开)' })
  async getPublicTheme(@Query('tenantId') tenantId: string) {
    return this.themeService.getPublicThemeConfig(parseRequiredTenantId(tenantId));
  }

  @Get('config')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取主题配置' })
  async getConfig(@TenantId() tenantId: number) {
    return this.themeService.getThemeConfig(tenantId);
  }

  @Put('config')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '更新主题配置' })
  async updateConfig(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Body() data: UpdateThemeDto,
  ) {
    return this.themeService.updateThemeConfig(tenantId, data, userId);
  }

  @Get('templates')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取可用模板列表' })
  async getTemplates() {
    return this.themeService.getTemplates();
  }
}
