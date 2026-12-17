/**
 * 文件路径: src/modules/member/member.controller.ts
 * 功能: 会员管理控制器
 */

import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Res,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { MemberService } from './member.service';
import {
  QueryMemberDto,
  CreateMemberCardDto,
  PurchaseMemberCardDto,
  UpdateMemberCardDto,
  UpdateMemberDto,
  AssignCoachDto,
  SendNotificationDto,
  QueryCardTemplateDto,
  CreateCardTemplateDto,
  UpdateCardTemplateDto,
  FreezeCardDto,
  RenewCardDto,
  RefundCardDto,
} from './dto';
import { OwnerAuthGuard } from '../../common/guards/owner-auth.guard';
import { StaffAuthGuard, StaffRoles } from '../../common/guards/staff-auth.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';

@ApiTags('会员管理')
@Controller('member')
export class MemberController {
  constructor(private readonly memberService: MemberService) {}

  // ==================== 公开API ====================

  @Get('template/public')
  @ApiOperation({ summary: '获取公开的会员卡模板列表(无需登录)' })
  async getPublicCardTemplates(@Query('tenantId', ParseIntPipe) tenantId: number) {
    return this.memberService.getPublicCardTemplates(tenantId);
  }

  // ==================== 用户自己购买会员卡 ====================

  @Post('purchase')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '用户购买会员卡' })
  async purchaseCard(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Body() body: PurchaseMemberCardDto
  ) {
    return this.memberService.purchaseMemberCard(tenantId, userId, body.templateId, body.saleCode);
  }

  @Get('card-sale-link/:saleCode')
  @ApiOperation({ summary: '解析教练售卡码' })
  async getCardSaleLink(@Param('saleCode') saleCode: string) {
    return this.memberService.getCardSaleLinkDetail(saleCode);
  }

  // ==================== 会员 CRUD ====================

  @Post('card-sale-link/:saleCode/share-open')
  @ApiOperation({ summary: '记录售卡分享链接打开' })
  async recordCardSaleLinkOpen(@Param('saleCode') saleCode: string, @Body() body: { channel?: string }) {
    return this.memberService.recordCardSaleLinkOpen(saleCode, body?.channel);
  }

  @Get('my-cards')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '获取我的会员卡列表(用户)' })
  async getMyCards(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
  ) {
    return this.memberService.getUserCards(tenantId, userId);
  }

  @Get()
  @ApiBearerAuth()
  @UseGuards(StaffAuthGuard)
  @ApiOperation({ summary: '获取会员列表' })
  async findAll(@TenantId() tenantId: number, @Query() query: QueryMemberDto) {
    return this.memberService.findAll(tenantId, query);
  }

  @Get('expiring')
  @ApiBearerAuth()
  @UseGuards(StaffAuthGuard)
  @ApiOperation({ summary: '获取即将到期会员' })
  async getExpiringMembers(
    @TenantId() tenantId: number,
    @Query('days', new ParseIntPipe({ optional: true })) days?: number
  ) {
    return this.memberService.getExpiringMembers(tenantId, days || 7);
  }

  @Get(':id(\\d+)')
  @ApiBearerAuth()
  @UseGuards(StaffAuthGuard)
  @ApiOperation({ summary: '获取会员详情' })
  async findOne(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.memberService.findOne(tenantId, id);
  }

  @Put(':id(\\d+)')
  @ApiBearerAuth()
  @UseGuards(StaffAuthGuard)
  @ApiOperation({ summary: '更新会员信息' })
  async update(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMemberDto
  ) {
    return this.memberService.update(tenantId, id, dto);
  }

  // ==================== 会员卡管理 ====================

  @Post('card')
  @ApiBearerAuth()
  @UseGuards(StaffAuthGuard)
  @ApiOperation({ summary: '为会员创建会员卡' })
  async createMemberCard(
    @TenantId() tenantId: number,
    @Body() dto: CreateMemberCardDto
  ) {
    return this.memberService.createMemberCard(tenantId, dto);
  }

  @Put('card/:id')
  @ApiBearerAuth()
  @UseGuards(StaffAuthGuard)
  @ApiOperation({ summary: '更新会员卡信息' })
  async updateMemberCard(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMemberCardDto
  ) {
    return this.memberService.updateMemberCard(tenantId, id, dto);
  }

  @Post('card/:id/freeze')
  @ApiBearerAuth()
  @UseGuards(StaffAuthGuard)
  @StaffRoles('OWNER', 'MANAGER')
  @ApiOperation({ summary: '冻结会员卡' })
  async freezeCard(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: FreezeCardDto,
    @CurrentUser('id') operatorId: number,
  ) {
    return this.memberService.freezeCard(tenantId, id, dto.days, operatorId);
  }

  @Post('card/:id/unfreeze')
  @ApiBearerAuth()
  @UseGuards(StaffAuthGuard)
  @StaffRoles('OWNER', 'MANAGER')
  @ApiOperation({ summary: '解冻会员卡' })
  async unfreezeCard(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') operatorId: number,
  ) {
    return this.memberService.unfreezeCard(tenantId, id, operatorId);
  }

  @Post('card/:id/renew')
  @ApiBearerAuth()
  @UseGuards(StaffAuthGuard)
  @StaffRoles('OWNER', 'MANAGER')
  @ApiOperation({ summary: '续费会员卡' })
  async renewCard(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RenewCardDto,
    @CurrentUser('id') operatorId: number,
  ) {
    return this.memberService.renewCard(tenantId, id, dto, operatorId);
  }

  @Post('card/:id/refund')
  @ApiBearerAuth()
  @UseGuards(StaffAuthGuard)
  @StaffRoles('OWNER', 'MANAGER')
  @ApiOperation({ summary: '退卡' })
  async refundCard(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RefundCardDto,
    @CurrentUser('id') operatorId: number,
  ) {
    return this.memberService.refundCard(tenantId, id, operatorId, dto.reason);
  }

  // ==================== 教练分配 ====================

  @Post('assign-coach')
  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: '为会员分配教练' })
  async assignCoach(@TenantId() tenantId: number, @Body() dto: AssignCoachDto) {
    return this.memberService.assignCoach(tenantId, dto);
  }

  // ==================== 通知发送 ====================

  @Post('notification')
  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: '发送通知给会员' })
  async sendNotification(
    @TenantId() tenantId: number,
    @Body() dto: SendNotificationDto
  ) {
    return this.memberService.sendNotification(tenantId, dto);
  }

  // ==================== 卡模板管理 ====================

  @Get('template/list')
  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: '获取会员卡模板列表' })
  async getCardTemplates(
    @TenantId() tenantId: number,
    @Query() query: QueryCardTemplateDto
  ) {
    return this.memberService.getCardTemplates(tenantId, query);
  }

  @Post('template')
  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: '创建会员卡模板' })
  async createCardTemplate(
    @TenantId() tenantId: number,
    @Body() dto: CreateCardTemplateDto
  ) {
    return this.memberService.createCardTemplate(tenantId, dto);
  }

  @Put('template/:id')
  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: '更新会员卡模板' })
  async updateCardTemplate(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCardTemplateDto
  ) {
    return this.memberService.updateCardTemplate(tenantId, id, dto);
  }

  @Delete('template/:id')
  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: '删除会员卡模板' })
  async deleteCardTemplate(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.memberService.deleteCardTemplate(tenantId, id);
  }

  // ==================== 批量导入 ====================

  @Post('import')
  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: '批量导入会员' })
  async importMembers(
    @TenantId() tenantId: number,
    @UploadedFile() file: Express.Multer.File
  ) {
    return this.memberService.importMembers(tenantId, file);
  }

  @Get('import/template')
  @ApiOperation({ summary: '下载会员导入模板' })
  async downloadTemplate(@Res() res: Response) {
    return this.memberService.downloadImportTemplate(res);
  }
}
