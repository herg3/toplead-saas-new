import {
  Body,
  Controller,
  Delete,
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
import { CoachService } from './coach.service';
import {
  AuditProfileDto,
  AuditCoachScheduleChangeRequestDto,
  BatchCreateCoachScheduleDto,
  CreateCoachCardSaleLinkDto,
  CreateCoachScheduleChangeRequestDto,
  CreateCoachDto,
  CreateCoachScheduleDto,
  CreateFollowUpDto,
  QueryCoachDto,
  QueryCoachScheduleChangeRequestDto,
  QueryFollowUpDto,
  QueryPerformanceDto,
  QueryProfileReviewDto,
  RecordCardSaleShareDto,
  SubmitProfileDto,
  UpdateCoachDto,
  UpdateCoachScheduleDto,
  UpdateScheduleSettingsDto,
  SuspendCoachScheduleDto,
  SubstituteCoachScheduleDto,
} from './dto';

@ApiTags('coach')
@Controller('coach')
export class CoachController {
  constructor(private readonly coachService: CoachService) {}

  @Get('public-list')
  @ApiOperation({ summary: 'public coach list' })
  async getPublicCoaches(@Query('tenantId', ParseIntPipe) tenantId: number) {
    return this.coachService.findPublicList(tenantId);
  }

  @Get('public/:id')
  @ApiOperation({ summary: 'public coach detail' })
  async getPublicCoach(
    @Param('id', ParseIntPipe) id: number,
    @Query('tenantId', ParseIntPipe) tenantId: number
  ) {
    return this.coachService.findOne(tenantId, id, true);
  }

  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @Get()
  @ApiOperation({ summary: 'owner get coach list' })
  async findAll(@TenantId() tenantId: number, @Query() query: QueryCoachDto) {
    return this.coachService.findAll(tenantId, query);
  }

  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @Get('ranking')
  @ApiOperation({ summary: 'owner get coach ranking' })
  async getRanking(
    @TenantId() tenantId: number,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number
  ) {
    return this.coachService.getRanking(tenantId, limit || 10);
  }

  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @Get('profile-reviews')
  @ApiOperation({ summary: 'owner get profile reviews' })
  async getProfileReviews(
    @TenantId() tenantId: number,
    @Query() query: QueryProfileReviewDto
  ) {
    return this.coachService.getProfileReviews(tenantId, query);
  }

  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @Get('profile-reviews/:reviewId')
  @ApiOperation({ summary: 'owner get profile review detail' })
  async getProfileReviewDetail(
    @TenantId() tenantId: number,
    @Param('reviewId', ParseIntPipe) reviewId: number
  ) {
    return this.coachService.getProfileReviewDetail(tenantId, reviewId);
  }

  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @Put('profile-reviews/:reviewId/audit')
  @ApiOperation({ summary: 'owner audit coach profile' })
  async auditProfile(
    @TenantId() tenantId: number,
    @Param('reviewId', ParseIntPipe) reviewId: number,
    @Body() dto: AuditProfileDto,
    @CurrentUser('id') auditedBy: number
  ) {
    return this.coachService.auditProfile(tenantId, reviewId, dto, auditedBy);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Get('my-profile')
  @ApiOperation({ summary: 'coach get own profile' })
  async getMyProfile(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number
  ) {
    return this.coachService.getMyProfile(tenantId, userId);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Get('stats')
  @ApiOperation({ summary: 'coach get own stats' })
  async getMyStats(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query('date') date?: string
  ) {
    return this.coachService.getMyStats(tenantId, userId, date);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Get('my-schedule')
  @ApiOperation({ summary: 'coach get own daily schedule' })
  async getMySchedule(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query('date') date?: string
  ) {
    return this.coachService.getMySchedule(tenantId, userId, date);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Get('my-courses')
  @ApiOperation({ summary: 'coach get own courses' })
  async getMyCourses(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number
  ) {
    return this.coachService.getMyCourses(tenantId, userId);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Get('my/card-templates')
  @ApiOperation({ summary: 'coach get sellable card templates' })
  async getMyCardTemplates(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number
  ) {
    return this.coachService.getMyCardTemplates(tenantId, userId);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Post('my/card-sale-links')
  @ApiOperation({ summary: 'coach create card sale link' })
  async createMyCardSaleLink(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Body() dto: CreateCoachCardSaleLinkDto
  ) {
    return this.coachService.createMyCardSaleLink(tenantId, userId, dto);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Get('my/card-sale-links')
  @ApiOperation({ summary: 'coach get own card sale links' })
  async getMyCardSaleLinks(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number
  ) {
    return this.coachService.getMyCardSaleLinks(tenantId, userId);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Post('my/card-sale-links/:id/disable')
  @ApiOperation({ summary: 'coach disable own card sale link' })
  async disableMyCardSaleLink(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.coachService.disableMyCardSaleLink(tenantId, userId, id);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Post('my/card-sale-links/:id/share')
  @ApiOperation({ summary: 'coach record card sale link share' })
  async recordMyCardSaleShare(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RecordCardSaleShareDto
  ) {
    return this.coachService.recordMyCardSaleShare(tenantId, userId, id, dto);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Get('my/card-sale-links/:id/assets')
  @ApiOperation({ summary: 'coach get card sale link poster and mini code status' })
  async getMyCardSaleAssets(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.coachService.getMyCardSaleAssets(tenantId, userId, id);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Post('my-schedule')
  @ApiOperation({ summary: 'coach create single schedule' })
  async createMySchedule(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Body() dto: CreateCoachScheduleDto
  ) {
    return this.coachService.createMySchedule(tenantId, userId, dto);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Post('my-schedule/batch')
  @ApiOperation({ summary: 'coach batch create schedule' })
  async batchCreateMySchedule(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Body() dto: BatchCreateCoachScheduleDto
  ) {
    return this.coachService.batchCreateMySchedule(tenantId, userId, dto);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Get('schedule')
  @ApiOperation({ summary: 'coach get schedule detail list' })
  async getScheduleDetailList(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query('date') date?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string
  ) {
    return this.coachService.getScheduleDetailList(tenantId, userId, date, startDate, endDate);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Put('schedule/:id/start')
  @ApiOperation({ summary: 'coach start schedule' })
  async startMySchedule(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.coachService.startMySchedule(tenantId, userId, id);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Put('schedule/:id/end')
  @ApiOperation({ summary: 'coach end schedule' })
  async endMySchedule(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.coachService.endMySchedule(tenantId, userId, id);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Put('my-schedule/:id/reschedule')
  @ApiOperation({ summary: 'coach reschedule own schedule' })
  async rescheduleMySchedule(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCoachScheduleDto
  ) {
    return this.coachService.rescheduleMySchedule(tenantId, userId, id, dto);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Post('my-schedule/:id/suspend')
  @ApiOperation({ summary: 'coach suspend own schedule' })
  async suspendMySchedule(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SuspendCoachScheduleDto
  ) {
    return this.coachService.suspendMySchedule(tenantId, userId, id, dto);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Put('my-schedule/:id/substitute')
  @ApiOperation({ summary: 'coach substitute own schedule' })
  async substituteMySchedule(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SubstituteCoachScheduleDto
  ) {
    return this.coachService.substituteMySchedule(tenantId, userId, id, dto);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Get('my-schedule/change-requests')
  @ApiOperation({ summary: 'coach get own schedule change requests' })
  async getMyScheduleChangeRequests(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query() query: QueryCoachScheduleChangeRequestDto,
  ) {
    return this.coachService.getMyScheduleChangeRequests(tenantId, userId, query);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Post('my-schedule/change-request')
  @ApiOperation({ summary: 'coach submit schedule change request' })
  async createScheduleChangeRequest(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Body() dto: CreateCoachScheduleChangeRequestDto,
  ) {
    return this.coachService.createScheduleChangeRequest(tenantId, userId, dto);
  }

  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @Get('schedule-change-requests')
  @ApiOperation({ summary: 'owner get coach schedule change requests' })
  async getScheduleChangeRequests(
    @TenantId() tenantId: number,
    @Query() query: QueryCoachScheduleChangeRequestDto,
  ) {
    return this.coachService.getScheduleChangeRequests(tenantId, query);
  }

  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @Put('schedule-change-requests/:id/audit')
  @ApiOperation({ summary: 'owner audit coach schedule change request' })
  async auditScheduleChangeRequest(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
    @Body() dto: AuditCoachScheduleChangeRequestDto,
  ) {
    return this.coachService.auditScheduleChangeRequest(tenantId, id, userId, dto);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Get('students')
  @ApiOperation({ summary: 'coach get own students' })
  async getMyStudents(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query() query: QueryCoachDto
  ) {
    return this.coachService.getMyStudents(tenantId, userId, query);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Get('students/:studentUserId')
  @ApiOperation({ summary: 'coach get own student detail' })
  async getMyStudentDetail(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('studentUserId', ParseIntPipe) studentUserId: number
  ) {
    return this.coachService.getMyStudentDetail(tenantId, userId, studentUserId);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Post('students/follow-up')
  @ApiOperation({ summary: 'coach create student follow up' })
  async createMyStudentFollowUp(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Body() dto: CreateFollowUpDto
  ) {
    return this.coachService.createMyStudentFollowUp(tenantId, userId, dto);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Get('earnings')
  @ApiOperation({ summary: 'coach get own earnings' })
  async getMyEarnings(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string
  ) {
    return this.coachService.getMyEarnings(tenantId, userId, { startDate, endDate });
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Get('my-withdraws')
  @ApiOperation({ summary: 'coach get withdraw records and balance' })
  async getMyWithdraws(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number
  ) {
    const [records, balance] = await Promise.all([
      this.coachService.getMyWithdraws(tenantId, userId),
      this.coachService.getMyEarningBalance(tenantId, userId),
    ]);
    return { records, balance };
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Post('withdraw')
  @ApiOperation({ summary: 'coach submit withdraw request' })
  async createWithdraw(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Body() dto: { amount: number; accountType: string; accountName: string; accountNo?: string }
  ) {
    return this.coachService.createWithdraw(tenantId, userId, dto);
  }

  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @Get('withdraw-list')
  @ApiOperation({ summary: 'owner get withdraw list' })
  async getWithdrawList(
    @TenantId() tenantId: number,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string
  ) {
    return this.coachService.getWithdrawList(tenantId, {
      status: status !== undefined ? parseInt(status) : undefined,
      page: page ? parseInt(page) : 1,
      pageSize: pageSize ? parseInt(pageSize) : 20,
    });
  }

  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @Put('withdraw/:withdrawId/process')
  @ApiOperation({ summary: 'owner process withdraw request' })
  async processWithdraw(
    @TenantId() tenantId: number,
    @Param('withdrawId', ParseIntPipe) withdrawId: number,
    @Body() dto: { status: number; remark?: string },
    @CurrentUser('id') processedBy: number
  ) {
    return this.coachService.processWithdraw(tenantId, withdrawId, dto, processedBy);
  }

  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @Get(':id')
  @ApiOperation({ summary: 'owner get coach detail' })
  async findOne(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.coachService.findOne(tenantId, id);
  }

  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @Post()
  @ApiOperation({ summary: 'owner create coach' })
  async create(@TenantId() tenantId: number, @Body() dto: CreateCoachDto) {
    return this.coachService.create(tenantId, dto);
  }

  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @Put(':id')
  @ApiOperation({ summary: 'owner update coach' })
  async update(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCoachDto
  ) {
    return this.coachService.update(tenantId, id, dto);
  }

  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @Delete(':id')
  @ApiOperation({ summary: 'owner resign coach' })
  async resign(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.coachService.resign(tenantId, id);
  }

  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @Get(':id/schedule-settings')
  @ApiOperation({ summary: 'owner get coach schedule settings' })
  async getScheduleSettings(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.coachService.getScheduleSettings(tenantId, id);
  }

  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @Put(':id/schedule-settings')
  @ApiOperation({ summary: 'owner update coach schedule settings' })
  async updateScheduleSettings(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateScheduleSettingsDto
  ) {
    return this.coachService.updateScheduleSettings(tenantId, id, dto);
  }

  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @Get(':id/performance')
  @ApiOperation({ summary: 'owner get coach performance' })
  async getPerformance(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Query() query: QueryPerformanceDto
  ) {
    return this.coachService.getPerformance(tenantId, id, query);
  }

  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @Post(':id/follow-up')
  @ApiOperation({ summary: 'owner create follow up' })
  async createFollowUp(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateFollowUpDto
  ) {
    return this.coachService.createFollowUp(tenantId, id, dto);
  }

  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @Get(':id/follow-ups')
  @ApiOperation({ summary: 'owner get follow ups' })
  async getFollowUps(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Query() query: QueryFollowUpDto
  ) {
    return this.coachService.getFollowUps(tenantId, id, query);
  }

  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @Get(':id/pending-follow-ups')
  @ApiOperation({ summary: 'owner get pending follow ups' })
  async getPendingFollowUps(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.coachService.getPendingFollowUps(tenantId, id);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Post('profile/submit')
  @ApiOperation({ summary: 'coach submit profile review' })
  async submitProfile(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Body() dto: SubmitProfileDto
  ) {
    return this.coachService.submitProfile(tenantId, userId, dto);
  }

  @ApiBearerAuth()
  @UseGuards(CoachAuthGuard)
  @Get('profile/status')
  @ApiOperation({ summary: 'coach get profile review status' })
  async getMyProfileStatus(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number
  ) {
    return this.coachService.getMyProfileStatus(tenantId, userId);
  }

  @ApiBearerAuth()
  @UseGuards(OwnerAuthGuard)
  @Post('import')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'owner import coaches' })
  async importCoaches(
    @TenantId() tenantId: number,
    @UploadedFile() file: Express.Multer.File
  ) {
    return this.coachService.importCoaches(tenantId, file);
  }

  @Get('import/template')
  @ApiOperation({ summary: 'download import template' })
  async downloadTemplate(@Res() res: Response) {
    return this.coachService.downloadImportTemplate(res);
  }
}
