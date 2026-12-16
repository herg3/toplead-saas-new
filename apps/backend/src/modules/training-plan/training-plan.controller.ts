import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { CoachAuthGuard } from '../../common/guards/coach-auth.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import {
  QueryTrainingPlanDto,
  QueryTrainingPlanTemplateDto,
  UpdateTrainingPlanDto,
  UpsertTrainingPlanDto,
  UpsertTrainingPlanTemplateDto,
} from './dto';
import { TrainingPlanService } from './training-plan.service';

@ApiTags('Training Plans')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('training-plans/my')
export class TrainingPlanUserController {
  constructor(private readonly trainingPlanService: TrainingPlanService) {}

  @Get()
  @ApiOperation({ summary: 'Get current member training plans' })
  findMyPlans(
    @TenantId() tenantId: number,
    @Query() query: QueryTrainingPlanDto,
  ) {
    return this.trainingPlanService.findMyPlans(tenantId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get current member training plan detail' })
  findMyPlanDetail(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.trainingPlanService.findMyPlanDetail(tenantId, id);
  }
}

@ApiTags('Coach Training Plans')
@ApiBearerAuth()
@UseGuards(CoachAuthGuard)
@Controller('coach/my/training-plans')
export class TrainingPlanCoachController {
  constructor(private readonly trainingPlanService: TrainingPlanService) {}

  @Get()
  @ApiOperation({ summary: 'Get current coach training plans' })
  findCoachPlans(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query() query: QueryTrainingPlanDto,
  ) {
    return this.trainingPlanService.findCoachPlans(tenantId, userId, query);
  }

  @Get('templates')
  @ApiOperation({ summary: 'Get current coach training plan templates' })
  findCoachTemplates(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query() query: QueryTrainingPlanTemplateDto,
  ) {
    return this.trainingPlanService.findCoachTemplates(tenantId, userId, query);
  }

  @Post('templates')
  @ApiOperation({ summary: 'Create current coach training plan template' })
  createCoachTemplate(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Body() body: UpsertTrainingPlanTemplateDto,
  ) {
    return this.trainingPlanService.createCoachTemplate(tenantId, userId, body);
  }

  @Post('templates/:id/use')
  @ApiOperation({ summary: 'Use current coach training plan template' })
  useCoachTemplate(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.trainingPlanService.useCoachTemplate(tenantId, userId, id);
  }

  @Delete('templates/:id')
  @ApiOperation({ summary: 'Archive current coach training plan template' })
  archiveCoachTemplate(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.trainingPlanService.archiveCoachTemplate(tenantId, userId, id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get current coach training plan detail' })
  findCoachPlanDetail(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.trainingPlanService.findCoachPlanDetail(tenantId, userId, id);
  }

  @Post()
  @ApiOperation({ summary: 'Create current coach training plan' })
  createCoachPlan(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Body() body: UpsertTrainingPlanDto,
  ) {
    return this.trainingPlanService.createCoachPlan(tenantId, userId, body);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update current coach training plan' })
  updateCoachPlan(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateTrainingPlanDto,
  ) {
    return this.trainingPlanService.updateCoachPlan(tenantId, userId, id, body);
  }
}
