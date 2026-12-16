/**
 * 文件路径: src/modules/course/course.controller.ts
 * 功能: 课程管理控制器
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
} from '@nestjs/common';
import { AllowPublicTenantQuery } from '../../common/decorators/allow-public-tenant-query.decorator';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { CourseService } from './course.service';
import {
  QueryCourseDto,
  CreateCourseDto,
  UpdateCourseDto,
  QueryScheduleDto,
  CreateScheduleDto,
  BatchCreateScheduleDto,
  PreviewScheduleChangeDto,
  QueryScheduleConflictDto,
  QueryScheduleDashboardDto,
  SuspendScheduleDto,
  QueryScheduleTimelineDto,
  UpdateScheduleDto,
} from './dto';
import { OwnerAuthGuard } from '../../common/guards/owner-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { parseRequiredTenantId } from '../../common/utils/tenant-id.util';

@ApiTags('课程管理')
@Controller('course')
export class CourseController {
  constructor(private readonly courseService: CourseService) {}

  private toDateLabel(value: Date) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  // ==================== 公开接口(小程序用) ====================

  @Get('public/schedule')
  @AllowPublicTenantQuery()
  @ApiOperation({ summary: '获取课程排期(公开)' })
  async getPublicSchedules(
    @Query('tenantId') tenantId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @Query('coachId') coachId?: string,
    @Query('limit') limit?: string,
    @Query('pageSize') pageSize?: string,
    @Query('forExport') forExport?: string,
    @Query('export') exportFlag?: string,
  ) {
    const id = parseRequiredTenantId(tenantId);
    const today = new Date();
    const defaultStartDate = new Date(today);
    const defaultEndDate = new Date(today);
    defaultEndDate.setDate(defaultEndDate.getDate() + 29);

    const resolvedStartDate =
      startDate && !Number.isNaN(new Date(startDate).getTime())
        ? startDate
        : this.toDateLabel(defaultStartDate);
    const resolvedEndDate =
      endDate && !Number.isNaN(new Date(endDate).getTime())
        ? endDate
        : this.toDateLabel(defaultEndDate);
    const resolvedLimit = parseInt(limit || pageSize || '', 10) || undefined;

    return this.courseService.getCachedCalendarSchedulesByDateRange(
      id,
      resolvedStartDate,
      resolvedEndDate,
      coachId ? parseInt(coachId, 10) : undefined,
      resolvedLimit,
      { requireScheduleExportEnabled: forExport === 'true' || forExport === '1' || exportFlag === 'true' || exportFlag === '1' },
    );
  }

  @Get('public/schedule/:id')
  @AllowPublicTenantQuery()
  @ApiOperation({ summary: '获取单个排课详情(公开)' })
  async getPublicScheduleById(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
  ) {
    return this.courseService.getCachedPublicScheduleById(
      parseInt(id, 10),
      parseRequiredTenantId(tenantId),
    );
  }

  // ==================== 课程 CRUD ====================

  @Get()
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取课程列表' })
  async findAll(@TenantId() tenantId: number, @Query() query: QueryCourseDto) {
    return this.courseService.findAll(tenantId, query);
  }

  @Get(':id(\\d+)')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取课程详情' })
  async findOne(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.courseService.findOne(tenantId, id);
  }

  @Post()
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '创建课程' })
  async create(@TenantId() tenantId: number, @Body() dto: CreateCourseDto) {
    return this.courseService.create(tenantId, dto);
  }

  @Put(':id(\\d+)')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '更新课程' })
  async update(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCourseDto
  ) {
    return this.courseService.update(tenantId, id, dto);
  }

  @Delete(':id(\\d+)')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '删除课程(下架)' })
  async remove(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.courseService.remove(tenantId, id);
  }

  // ==================== 排课管理 ====================

  @Get('schedule/list')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取排课列表' })
  async getSchedules(
    @TenantId() tenantId: number,
    @Query() query: QueryScheduleDto
  ) {
    return this.courseService.getSchedules(tenantId, query);
  }

  @Get('schedule/calendar')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取日历视图排课' })
  async getCalendarSchedules(
    @TenantId() tenantId: number,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @Query('coachId') coachId?: string
  ) {
    return this.courseService.getCalendarSchedulesByDateRange(
      tenantId, 
      startDate, 
      endDate, 
      coachId ? parseInt(coachId) : undefined
    );
  }

  @Get('schedule/dashboard')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取排课驾驶舱概览' })
  async getScheduleDashboard(
    @TenantId() tenantId: number,
    @Query() query: QueryScheduleDashboardDto,
  ) {
    return this.courseService.getScheduleDashboard(tenantId, query);
  }

  @Get('schedule/timeline')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取排课时间轴视图' })
  async getScheduleTimeline(
    @TenantId() tenantId: number,
    @Query() query: QueryScheduleTimelineDto,
  ) {
    return this.courseService.getScheduleTimeline(tenantId, query);
  }

  @Get('schedule/conflicts')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取排课冲突列表' })
  async getScheduleConflicts(
    @TenantId() tenantId: number,
    @Query() query: QueryScheduleConflictDto,
  ) {
    return this.courseService.getScheduleConflicts(tenantId, query);
  }

  @Post('schedule')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '创建单个排课' })
  async createSchedule(
    @TenantId() tenantId: number,
    @Body() dto: CreateScheduleDto
  ) {
    return this.courseService.createSchedule(tenantId, dto);
  }

  @Post('schedule/batch')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '批量创建排课' })
  async batchCreateSchedule(
    @TenantId() tenantId: number,
    @Body() dto: BatchCreateScheduleDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.courseService.batchCreateSchedule(tenantId, dto, {
      role: 'OWNER',
      id: userId,
    });
  }

  @Put('schedule/:id')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '更新排课' })
  async updateSchedule(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateScheduleDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.courseService.updateSchedule(tenantId, id, dto, { role: 'OWNER', id: userId });
  }

  @Post('schedule/:id/reschedule')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '调课' })
  async rescheduleSchedule(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateScheduleDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.courseService.rescheduleSchedule(tenantId, id, dto, { role: 'OWNER', id: userId });
  }

  @Post('schedule/:id/change-preview')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '排课变更预览' })
  async previewScheduleChange(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PreviewScheduleChangeDto,
  ) {
    return this.courseService.previewScheduleChange(tenantId, id, dto);
  }

  @Post('schedule/:id/substitute')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '代课' })
  async substituteSchedule(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateScheduleDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.courseService.substituteSchedule(tenantId, id, dto, { role: 'OWNER', id: userId });
  }

  @Post('schedule/:id/suspend')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '停课' })
  async suspendSchedule(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SuspendScheduleDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.courseService.suspendSchedule(tenantId, id, dto, { role: 'OWNER', id: userId });
  }

  @Delete('schedule/:id')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '取消排课' })
  async cancelSchedule(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
  ) {
    return this.courseService.cancelSchedule(tenantId, id, undefined, { role: 'OWNER', id: userId });
  }
}
