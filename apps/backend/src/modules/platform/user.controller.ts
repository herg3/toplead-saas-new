/**
 * 文件路径: src/modules/platform/user.controller.ts
 * 功能: 平台用户管理控制器
 */

import { Controller, Get, Put, Post, Param, Query, Body, UseGuards, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';
import { PlatformAuthGuard } from '../../common/guards/platform-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PlatformUserService } from './user.service';
import { QueryPlatformUserDto, QueryTenantUserGroupDto, UpdatePlatformUserDto, ResetPasswordDto } from './dto';


class ChangePlatformPasswordDto {
  @ApiProperty()
  @IsString()
  currentPassword: string;

  @ApiProperty()
  @IsString()
  @MinLength(6)
  newPassword: string;
}
@ApiTags('P端-用户管理')
@ApiBearerAuth()
@UseGuards(PlatformAuthGuard)
@Controller('platform/user')
export class PlatformUserController {
  constructor(private readonly userService: PlatformUserService) {}

  @Put('password')
  @ApiOperation({ summary: '修改当前平台管理员密码' })
  async changeOwnPassword(
    @Body() dto: ChangePlatformPasswordDto,
    @CurrentUser('id') operatorId: number,
  ) {
    return this.userService.changeOwnPassword(operatorId, dto);
  }
  @Get()
  @ApiOperation({ summary: '获取用户列表' })
  async findAll(@Query() query: QueryPlatformUserDto) {
    return this.userService.findAll(query);
  }

  @Get('stats')
  @ApiOperation({ summary: '获取用户统计' })
  async getStats() {
    return this.userService.getStats();
  }

  @Get('tenants')
  @ApiOperation({ summary: '按商户获取用户分组' })
  async findTenantGroups(@Query() query: QueryTenantUserGroupDto) {
    return this.userService.findTenantGroups(query);
  }

  @Get('tenants/:tenantId/coaches')
  @ApiOperation({ summary: '获取商户教练列表' })
  async findTenantCoaches(
    @Param('tenantId', ParseIntPipe) tenantId: number,
    @Query() query: QueryTenantUserGroupDto,
  ) {
    return this.userService.findTenantCoaches(tenantId, query);
  }

  @Get('tenants/:tenantId/members')
  @ApiOperation({ summary: '获取商户学员列表' })
  async findTenantMembers(
    @Param('tenantId', ParseIntPipe) tenantId: number,
    @Query() query: QueryTenantUserGroupDto,
  ) {
    return this.userService.findTenantMembers(tenantId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: '获取用户详情' })
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return this.userService.findOne(id);
  }

  @Put(':id')
  @ApiOperation({ summary: '更新用户' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePlatformUserDto,
    @CurrentUser('id') operatorId: number,
  ) {
    return this.userService.update(id, dto, operatorId);
  }

  @Put(':id/status')
  @ApiOperation({ summary: '封禁/解封用户' })
  async toggleStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body('status') status: number,
    @CurrentUser('id') operatorId: number,
  ) {
    return this.userService.toggleStatus(id, status, operatorId);
  }

  @Put(':id/reset-password')
  @ApiOperation({ summary: '重置密码' })
  async resetPassword(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResetPasswordDto,
    @CurrentUser('id') operatorId: number,
  ) {
    return this.userService.resetPassword(id, dto, operatorId);
  }

  @Post('admin')
  @ApiOperation({ summary: '创建平台管理员' })
  async createPlatformAdmin(
    @Body('phone') phone: string,
    @Body('password') password: string,
    @Body('nickname') nickname: string | undefined,
    @CurrentUser('id') operatorId: number,
  ) {
    return this.userService.createPlatformAdmin(phone, password, nickname, operatorId);
  }
}


