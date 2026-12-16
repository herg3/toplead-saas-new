import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { CoachAuthGuard } from '../../common/guards/coach-auth.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OwnerAuthGuard } from '../../common/guards/owner-auth.guard';
import { TrainingRecordService } from './training-record.service';
import {
  AddTrainingRecordImageDto,
  CreateManualTrainingRecordDto,
  QueryTrainingRecordDto,
  UpdateCoachNoteDto,
  UpdateMemberNoteDto,
  UpdateOwnerTrainingRecordDto,
} from './dto';

@ApiTags('Training Records')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('training-records/my')
export class TrainingRecordUserController {
  constructor(private readonly trainingRecordService: TrainingRecordService) {}

  @Post()
  @ApiOperation({ summary: 'Create manual current member training record' })
  createMyManualRecord(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Body() body: CreateManualTrainingRecordDto,
  ) {
    return this.trainingRecordService.createMyManualRecord(tenantId, userId, body);
  }

  @Get()
  @ApiOperation({ summary: 'Get current member training records' })
  findMyRecords(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query() query: QueryTrainingRecordDto,
  ) {
    return this.trainingRecordService.findMyRecords(tenantId, userId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get current member training record detail' })
  findMyRecordDetail(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.trainingRecordService.findMyRecordDetail(tenantId, userId, id);
  }

  @Put(':id/note')
  @ApiOperation({ summary: 'Update current member training note' })
  updateMyNote(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateMemberNoteDto,
  ) {
    return this.trainingRecordService.updateMyNote(tenantId, userId, id, body);
  }

  @Post(':id/images')
  @ApiOperation({ summary: 'Add current member training image' })
  addMyImage(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: AddTrainingRecordImageDto,
  ) {
    return this.trainingRecordService.addMyImage(tenantId, userId, id, body);
  }

  @Delete(':id/images/:imageId')
  @ApiOperation({ summary: 'Delete current member training image' })
  deleteMyImage(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Param('imageId', ParseIntPipe) imageId: number,
  ) {
    return this.trainingRecordService.deleteMyImage(tenantId, userId, id, imageId);
  }
}

@ApiTags('Coach Training Records')
@ApiBearerAuth()
@UseGuards(CoachAuthGuard)
@Controller('coach/my/training-records')
export class TrainingRecordCoachController {
  constructor(private readonly trainingRecordService: TrainingRecordService) {}

  @Get()
  @ApiOperation({ summary: 'Get current coach training records' })
  findCoachRecords(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query() query: QueryTrainingRecordDto,
  ) {
    return this.trainingRecordService.findCoachRecords(tenantId, userId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get current coach training record detail' })
  findCoachRecordDetail(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.trainingRecordService.findCoachRecordDetail(tenantId, userId, id);
  }

  @Put(':id/note')
  @ApiOperation({ summary: 'Update current coach training note' })
  updateCoachNote(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateCoachNoteDto,
  ) {
    return this.trainingRecordService.updateCoachNote(tenantId, userId, id, body);
  }

  @Post(':id/images')
  @ApiOperation({ summary: 'Add current coach training image' })
  addCoachImage(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: AddTrainingRecordImageDto,
  ) {
    return this.trainingRecordService.addCoachImage(tenantId, userId, id, body);
  }

  @Delete(':id/images/:imageId')
  @ApiOperation({ summary: 'Delete current coach training image' })
  deleteCoachImage(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Param('imageId', ParseIntPipe) imageId: number,
  ) {
    return this.trainingRecordService.deleteCoachImage(tenantId, userId, id, imageId);
  }
}

@ApiTags('Owner Training Records')
@ApiBearerAuth()
@UseGuards(OwnerAuthGuard)
@Controller('training-records')
export class TrainingRecordOwnerController {
  constructor(private readonly trainingRecordService: TrainingRecordService) {}

  @Get()
  @ApiOperation({ summary: 'Get owner training records' })
  findOwnerRecords(@TenantId() tenantId: number, @Query() query: QueryTrainingRecordDto) {
    return this.trainingRecordService.findOwnerRecords(tenantId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get owner training record detail' })
  findOwnerRecordDetail(@TenantId() tenantId: number, @Param('id', ParseIntPipe) id: number) {
    return this.trainingRecordService.findOwnerRecordDetail(tenantId, id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update owner training record notes or status' })
  updateOwnerRecord(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateOwnerTrainingRecordDto,
  ) {
    return this.trainingRecordService.updateOwnerRecord(tenantId, id, body);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Archive owner training record' })
  archiveOwnerRecord(@TenantId() tenantId: number, @Param('id', ParseIntPipe) id: number) {
    return this.trainingRecordService.archiveOwnerRecord(tenantId, id);
  }

  @Delete(':id/images/:imageId')
  @ApiOperation({ summary: 'Delete owner training record image' })
  deleteOwnerImage(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Param('imageId', ParseIntPipe) imageId: number,
  ) {
    return this.trainingRecordService.deleteOwnerImage(tenantId, id, imageId);
  }
}
