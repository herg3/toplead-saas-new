/**
 * 文件路径: src/modules/platform/tenant.controller.ts
 * 功能: 商户管理控制器
 */

import { Controller, Get, Post, Put, Delete, Param, Query, Body, UseGuards, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PlatformAuthGuard } from '../../common/guards/platform-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { TenantService } from './tenant.service';
import { QueryTenantDto, CreateTenantDto, UpdateTenantDto, QueryTenantApplicationDto, AuditTenantApplicationDto, CreateTenantApplicationDto, UpdateTenantFeaturesDto } from './dto';

// ==================== 公开接口(小程序用) ====================
@ApiTags('公开-商户')
@Controller('tenant/public')
export class TenantPublicController {
  constructor(private readonly tenantService: TenantService) {}

  @Get('list')
  @ApiOperation({ summary: '获取已上线商户列表(公开)' })
  async getPublicTenantList() {
    return this.tenantService.findPublicTenants();
  }

  @Get(':id')
  @ApiOperation({ summary: '获取商户详情(公开)' })
  async getPublicTenantDetail(@Param('id', ParseIntPipe) id: number) {
    return this.tenantService.findPublicTenantDetail(id);
  }

  @Post('apply')
  @ApiOperation({ summary: '提交商户入驻申请' })
  async submitApplication(@Body() dto: CreateTenantApplicationDto) {
    return this.tenantService.createApplication(dto);
  }

  @Post('verify-invite')
  @ApiOperation({ summary: '验证邀请码' })
  async verifyInviteCode(@Body('inviteCode') inviteCode: string) {
    if (!inviteCode) return { valid: false };
    return this.tenantService.verifyInviteCode(inviteCode);
  }
}

// ==================== P端管理接口 ====================
@ApiTags('P端-商户管理')
@ApiBearerAuth()
@UseGuards(PlatformAuthGuard)
@Controller('platform/tenant')
export class TenantController {
  constructor(private readonly tenantService: TenantService) {}

  @Get()
  @ApiOperation({ summary: '获取商户列表' })
  async findAll(@Query() query: QueryTenantDto) {
    return this.tenantService.findAll(query);
  }

  @Get('simple')
  @ApiOperation({ summary: '获取商户简略列表(下拉)' })
  async findAllSimple() {
    return this.tenantService.findAllSimple();
  }

  @Get('applications')
  @ApiOperation({ summary: '获取入驻申请列表' })
  async findApplications(@Query() query: QueryTenantApplicationDto) {
    return this.tenantService.findApplications(query);
  }

  @Put('applications/:id/audit')
  @ApiOperation({ summary: '审核入驻申请' })
  async auditApplication(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AuditTenantApplicationDto,
    @CurrentUser('id') operatorId: number
  ) {
    return this.tenantService.auditApplication(id, dto, operatorId);
  }

  @Get(':id')
  @ApiOperation({ summary: '获取商户详情' })
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return this.tenantService.findOne(id);
  }

  @Get(':id/stats')
  @ApiOperation({ summary: '获取商户统计' })
  async getStats(@Param('id', ParseIntPipe) id: number) {
    return this.tenantService.getStats(id);
  }

  @Get(':id/invitees')
  @ApiOperation({ summary: '获取商户邀请的商家列表' })
  async getInvitees(@Param('id', ParseIntPipe) id: number) {
    return this.tenantService.getInvitees(id);
  }

  @Post()
  @ApiOperation({ summary: '创建商户' })
  async create(@Body() dto: CreateTenantDto, @CurrentUser('id') operatorId: number) {
    return this.tenantService.create(dto, operatorId);
  }

  @Put(':id')
  @ApiOperation({ summary: '更新商户' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTenantDto,
    @CurrentUser('id') operatorId: number,
  ) {
    return this.tenantService.update(id, dto, operatorId);
  }

  @Put(':id/status')
  @ApiOperation({ summary: '更新商户状态' })
  async toggleStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body('status') status: number,
    @CurrentUser('id') operatorId: number,
  ) {
    return this.tenantService.toggleStatus(id, status, operatorId);
  }

  @Put(':id/features')
  @ApiOperation({ summary: '更新商户功能开关' })
  async updateFeatures(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTenantFeaturesDto,
    @CurrentUser('id') operatorId: number,
  ) {
    return this.tenantService.updateFeatures(id, dto, operatorId);
  }
}
