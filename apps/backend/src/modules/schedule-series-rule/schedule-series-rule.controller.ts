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
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { StaffAuthGuard, StaffRoles } from '../../common/guards/staff-auth.guard';
import {
  CreateScheduleSeriesRuleDto,
  CreateScheduleExceptionDto,
  PreviewScheduleSeriesRuleChangeDto,
  QueryScheduleSeriesRuleDto,
  UpdateScheduleExceptionDto,
  UpdateScheduleSeriesRuleDto,
} from './dto';
import { ScheduleSeriesRuleService } from './schedule-series-rule.service';

@ApiTags('schedule-series-rule')
@Controller('course')
@UseGuards(StaffAuthGuard)
@StaffRoles('OWNER', 'MANAGER')
@ApiBearerAuth()
export class ScheduleSeriesRuleController {
  constructor(
    private readonly scheduleSeriesRuleService: ScheduleSeriesRuleService,
  ) {}

  @Post('schedule-series-rule')
  @ApiOperation({ summary: 'Create schedule series rule' })
  async createRule(
    @TenantId() tenantId: number,
    @Body() dto: CreateScheduleSeriesRuleDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.scheduleSeriesRuleService.createRule(tenantId, dto, {
      id: userId,
      role: 'OWNER',
    });
  }

  @Get('schedule-series-rule')
  @ApiOperation({ summary: 'List schedule series rules' })
  async findAll(
    @TenantId() tenantId: number,
    @Query() query: QueryScheduleSeriesRuleDto,
  ) {
    return this.scheduleSeriesRuleService.findAll(tenantId, query);
  }

  @Get('schedule-series-rule/:id/exceptions')
  @ApiOperation({ summary: 'List schedule rule exceptions' })
  async findExceptions(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.scheduleSeriesRuleService.findExceptions(tenantId, id);
  }

  @Post('schedule-series-rule/:id/change-preview')
  @ApiOperation({ summary: 'Preview schedule series rule change impact' })
  async previewRuleChange(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PreviewScheduleSeriesRuleChangeDto,
  ) {
    return this.scheduleSeriesRuleService.previewRuleChange(tenantId, id, dto);
  }

  @Put('schedule-series-rule/:id')
  @ApiOperation({ summary: 'Update schedule series rule' })
  async updateRule(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateScheduleSeriesRuleDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.scheduleSeriesRuleService.updateRule(tenantId, id, dto, {
      id: userId,
      role: 'OWNER',
    });
  }

  @Post('schedule-series-rule/:id/pause')
  @ApiOperation({ summary: 'Pause schedule series rule' })
  async pauseRule(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
  ) {
    return this.scheduleSeriesRuleService.pauseRule(tenantId, id, {
      id: userId,
      role: 'OWNER',
    });
  }

  @Post('schedule-series-rule/:id/resume')
  @ApiOperation({ summary: 'Resume schedule series rule' })
  async resumeRule(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
  ) {
    return this.scheduleSeriesRuleService.resumeRule(tenantId, id, {
      id: userId,
      role: 'OWNER',
    });
  }

  @Post('schedule-exception')
  @ApiOperation({ summary: 'Create schedule exception' })
  async createException(
    @TenantId() tenantId: number,
    @Body() dto: CreateScheduleExceptionDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.scheduleSeriesRuleService.createException(tenantId, dto, {
      id: userId,
      role: 'OWNER',
    });
  }

  @Put('schedule-exception/:id')
  @ApiOperation({ summary: 'Update schedule exception' })
  async updateException(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateScheduleExceptionDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.scheduleSeriesRuleService.updateException(tenantId, id, dto, {
      id: userId,
      role: 'OWNER',
    });
  }

  @Delete('schedule-exception/:id')
  @ApiOperation({ summary: 'Revoke schedule exception' })
  async removeException(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
  ) {
    return this.scheduleSeriesRuleService.removeException(tenantId, id, {
      id: userId,
      role: 'OWNER',
    });
  }
}
