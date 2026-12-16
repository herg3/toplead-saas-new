import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { CoachAuthGuard } from '../../common/guards/coach-auth.guard';
import { OwnerAuthGuard } from '../../common/guards/owner-auth.guard';
import { CustomerService } from './customer.service';
import {
  AdjustSalesCoachDto,
  AssignCustomerTagsDto,
  AuditReferralRewardDto,
  CreateCustomerTagDto,
  CreateCustomerFollowUpDto,
  QueryCoachSalesDto,
  QueryCustomerDto,
  QuerySalesGrowthDto,
  SendBirthdayReminderDto,
  TransferCustomerCoachDto,
  UpdateCustomerTagDto,
  UpdateCustomerProfileDto,
  UpsertCoachSalesTargetDto,
} from './dto';

@ApiTags('顾客档案')
@ApiBearerAuth()
@UseGuards(OwnerAuthGuard)
@Controller('customers')
export class CustomerOwnerController {
  constructor(private readonly customerService: CustomerService) {}

  @Get()
  @ApiOperation({ summary: '商家后台获取顾客档案列表' })
  findAll(@TenantId() tenantId: number, @Query() query: QueryCustomerDto) {
    return this.customerService.findOwnerCustomers(tenantId, query);
  }

  @Get('export')
  @ApiOperation({ summary: '商家后台导出顾客档案' })
  exportCustomers(@TenantId() tenantId: number, @Query() query: QueryCustomerDto, @Res() res: Response) {
    return this.customerService.exportCustomers(tenantId, query, res);
  }

  @Get('import/template')
  @ApiOperation({ summary: '下载顾客档案导入模板' })
  downloadImportTemplate(@Res() res: Response) {
    return this.customerService.downloadCustomerImportTemplate(res);
  }

  @Post('import')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: '商家后台导入顾客档案' })
  importCustomers(
    @TenantId() tenantId: number,
    @CurrentUser('id') operatorId: number,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.customerService.importCustomers(tenantId, operatorId, file);
  }

  @Get(':userId')
  @ApiOperation({ summary: '商家后台获取顾客档案详情' })
  findOne(@TenantId() tenantId: number, @Param('userId', ParseIntPipe) userId: number) {
    return this.customerService.findOwnerCustomerDetail(tenantId, userId);
  }

  @Put(':userId/profile')
  @ApiOperation({ summary: '商家后台更新顾客档案' })
  updateProfile(
    @TenantId() tenantId: number,
    @Param('userId', ParseIntPipe) userId: number,
    @CurrentUser('id') operatorId: number,
    @Body() dto: UpdateCustomerProfileDto,
  ) {
    return this.customerService.updateOwnerProfile(tenantId, userId, operatorId, dto);
  }

  @Post(':userId/transfer-coach')
  @ApiOperation({ summary: '商家后台转交负责教练' })
  transferCoach(
    @TenantId() tenantId: number,
    @Param('userId', ParseIntPipe) userId: number,
    @CurrentUser('id') operatorId: number,
    @Body() dto: TransferCustomerCoachDto,
  ) {
    return this.customerService.transferCustomerCoach(tenantId, userId, dto.coachId, operatorId, dto.reason);
  }

  @Post(':userId/adjust-sales-coach')
  @ApiOperation({ summary: '商家后台调整会员卡销售归属' })
  adjustSalesCoach(
    @TenantId() tenantId: number,
    @Param('userId', ParseIntPipe) userId: number,
    @CurrentUser('id') operatorId: number,
    @Body() dto: AdjustSalesCoachDto,
  ) {
    return this.customerService.adjustSalesCoach(tenantId, userId, operatorId, dto);
  }

  @Post(':userId/tags')
  @ApiOperation({ summary: '商家后台设置顾客标签' })
  assignTags(
    @TenantId() tenantId: number,
    @Param('userId', ParseIntPipe) userId: number,
    @CurrentUser('id') operatorId: number,
    @Body() dto: AssignCustomerTagsDto,
  ) {
    return this.customerService.assignCustomerTags(tenantId, userId, operatorId, dto.tagIds || []);
  }

  @Get(':userId/assignments')
  @ApiOperation({ summary: '商家后台获取顾客负责教练历史' })
  getAssignments(@TenantId() tenantId: number, @Param('userId', ParseIntPipe) userId: number) {
    return this.customerService.getAssignments(tenantId, userId);
  }
}

@ApiTags('顾客标签')
@ApiBearerAuth()
@UseGuards(OwnerAuthGuard)
@Controller('customer-tags')
export class CustomerTagController {
  constructor(private readonly customerService: CustomerService) {}

  @Get()
  @ApiOperation({ summary: '商家后台获取顾客标签字典' })
  findTags(@TenantId() tenantId: number) {
    return this.customerService.findCustomerTags(tenantId);
  }

  @Post()
  @ApiOperation({ summary: '商家后台创建顾客标签' })
  createTag(@TenantId() tenantId: number, @Body() dto: CreateCustomerTagDto) {
    return this.customerService.createCustomerTag(tenantId, dto);
  }

  @Put(':id')
  @ApiOperation({ summary: '商家后台更新顾客标签' })
  updateTag(@TenantId() tenantId: number, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateCustomerTagDto) {
    return this.customerService.updateCustomerTag(tenantId, id, dto);
  }
}

@ApiTags('教练销售')
@ApiBearerAuth()
@UseGuards(OwnerAuthGuard)
@Controller('coach-sales')
export class CoachSalesController {
  constructor(private readonly customerService: CustomerService) {}

  @Get('stats')
  @ApiOperation({ summary: '商家后台获取教练销售统计' })
  getStats(@TenantId() tenantId: number, @Query() query: QueryCoachSalesDto) {
    return this.customerService.getCoachSalesStats(tenantId, query);
  }

  @Get('cards')
  @ApiOperation({ summary: '商家后台获取开卡明细' })
  getCards(@TenantId() tenantId: number, @Query() query: QueryCoachSalesDto) {
    return this.customerService.getCoachSalesCards(tenantId, query, false);
  }

  @Get('unassigned-cards')
  @ApiOperation({ summary: '商家后台获取无归属开卡明细' })
  getUnassignedCards(@TenantId() tenantId: number, @Query() query: QueryCoachSalesDto) {
    return this.customerService.getCoachSalesCards(tenantId, query, true);
  }

  @Get('targets')
  @ApiOperation({ summary: '商家后台获取教练销售目标' })
  getTargets(@TenantId() tenantId: number, @Query() query: QuerySalesGrowthDto) {
    return this.customerService.getCoachSalesTargets(tenantId, query);
  }

  @Post('targets')
  @ApiOperation({ summary: '商家后台设置教练销售目标' })
  upsertTarget(
    @TenantId() tenantId: number,
    @CurrentUser('id') operatorId: number,
    @Body() dto: UpsertCoachSalesTargetDto,
  ) {
    return this.customerService.upsertCoachSalesTarget(tenantId, operatorId, dto);
  }

  @Get('leaderboard')
  @ApiOperation({ summary: '商家后台获取教练销售排行榜' })
  getLeaderboard(@TenantId() tenantId: number, @Query() query: QuerySalesGrowthDto) {
    return this.customerService.getCoachSalesLeaderboard(tenantId, query);
  }

  @Get('trend')
  @ApiOperation({ summary: '商家后台获取教练销售环比趋势' })
  getTrend(@TenantId() tenantId: number, @Query() query: QuerySalesGrowthDto) {
    return this.customerService.getCoachSalesTrend(tenantId, query);
  }

  @Get('share-stats')
  @ApiOperation({ summary: '售卡分享统计' })
  getShareStats(@TenantId() tenantId: number, @Query() query: QueryCoachSalesDto) {
    return this.customerService.getCoachSalesShareStats(tenantId, query);
  }

  @Get('referral-rewards')
  @ApiOperation({ summary: '商家后台获取裂变奖励记录' })
  getReferralRewards(@TenantId() tenantId: number, @Query() query: QueryCoachSalesDto) {
    return this.customerService.getReferralRewards(tenantId, query);
  }

  @Post('referral-rewards/:id/audit')
  @ApiOperation({ summary: '商家后台审核裂变奖励' })
  auditReferralReward(
    @TenantId() tenantId: number,
    @CurrentUser('id') operatorId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AuditReferralRewardDto,
  ) {
    return this.customerService.auditReferralReward(tenantId, id, operatorId, dto);
  }

  @Post('birthday-reminders/send')
  @ApiOperation({ summary: '商家后台触发生日订阅消息发送记录' })
  sendBirthdayReminders(@TenantId() tenantId: number, @Body() dto: SendBirthdayReminderDto) {
    return this.customerService.createBirthdayReminderSendLogs(tenantId, dto);
  }

  @Get('birthday-reminders/logs')
  @ApiOperation({ summary: '商家后台获取生日订阅消息发送日志' })
  getBirthdayReminderLogs(@TenantId() tenantId: number, @Query() query: QueryCoachSalesDto) {
    return this.customerService.getBirthdayReminderLogs(tenantId, query);
  }
}

@ApiTags('教练顾客')
@ApiBearerAuth()
@UseGuards(CoachAuthGuard)
@Controller('coach/my')
export class CoachCustomerController {
  constructor(private readonly customerService: CustomerService) {}

  @Get('sales-summary')
  @ApiOperation({ summary: '教练端获取本人开卡销售概览' })
  getMySalesSummary(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query() query: QueryCoachSalesDto,
  ) {
    return this.customerService.getMyCoachSalesSummary(tenantId, userId, query);
  }

  @Get('sales-growth')
  @ApiOperation({ summary: '教练端获取本人销售目标、排名和趋势' })
  getMySalesGrowth(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query() query: QuerySalesGrowthDto,
  ) {
    return this.customerService.getMyCoachSalesGrowth(tenantId, userId, query);
  }

  @Get('referral-rewards')
  @ApiOperation({ summary: '教练端获取本人裂变奖励记录' })
  getMyReferralRewards(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query() query: QueryCoachSalesDto,
  ) {
    return this.customerService.getMyReferralRewards(tenantId, userId, query);
  }

  @Get('customers')
  @ApiOperation({ summary: '教练端获取当前负责顾客列表' })
  findMyCustomers(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query() query: QueryCustomerDto,
  ) {
    return this.customerService.findCoachCustomers(tenantId, userId, query);
  }

  @Get('historical-customers')
  @ApiOperation({ summary: '教练端获取历史顾客列表' })
  findHistoricalCustomers(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query() query: QueryCustomerDto,
  ) {
    return this.customerService.findHistoricalCoachCustomers(tenantId, userId, query);
  }

  @Get('customers/:studentUserId')
  @ApiOperation({ summary: '教练端获取当前负责顾客档案' })
  findMyCustomerDetail(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('studentUserId', ParseIntPipe) studentUserId: number,
  ) {
    return this.customerService.findCoachCustomerDetail(tenantId, userId, studentUserId, false);
  }

  @Put('customers/:studentUserId/profile')
  @ApiOperation({ summary: '教练端更新当前负责顾客档案' })
  updateCoachCustomerProfile(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('studentUserId', ParseIntPipe) studentUserId: number,
    @Body() dto: UpdateCustomerProfileDto,
  ) {
    return this.customerService.updateCoachProfile(tenantId, userId, studentUserId, dto);
  }

  @Post('customers/:studentUserId/follow-ups')
  @ApiOperation({ summary: '教练端新增顾客跟进' })
  createFollowUp(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('studentUserId', ParseIntPipe) studentUserId: number,
    @Body() dto: CreateCustomerFollowUpDto,
  ) {
    return this.customerService.createCoachFollowUp(tenantId, userId, {
      ...dto,
      studentUserId,
    });
  }

  @Get('historical-customers/:studentUserId')
  @ApiOperation({ summary: '教练端获取历史顾客只读档案' })
  findHistoricalCustomer(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('studentUserId', ParseIntPipe) studentUserId: number,
  ) {
    return this.customerService.findCoachCustomerDetail(tenantId, userId, studentUserId, true);
  }

  @Get('customer-reminders')
  @ApiOperation({ summary: '教练端获取生日和风险提醒' })
  getReminders(@TenantId() tenantId: number, @CurrentUser('id') userId: number) {
    return this.customerService.getCoachReminders(tenantId, userId);
  }
}
