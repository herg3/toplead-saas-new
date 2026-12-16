import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { AllowPublicTenantQuery } from '../../common/decorators/allow-public-tenant-query.decorator';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OwnerAuthGuard } from '../../common/guards/owner-auth.guard';
import { ActivityService } from './activity.service';
import {
  QueryActivityDto,
  ReviewActivityRegistrationDto,
  UpdateActivityDto,
  UpdateActivityStatusDto,
  UpsertActivityDto,
} from './dto';

@ApiTags('Public Activities')
@Controller('activities/public')
export class ActivityPublicController {
  constructor(private readonly activityService: ActivityService) {}

  @Get()
  @AllowPublicTenantQuery()
  @ApiOperation({ summary: 'Get public activities by tenant' })
  findPublicList(@Query('tenantId') tenantId?: string) {
    return this.activityService.findPublicList(Number(tenantId || '0'));
  }

  @Get(':id')
  @AllowPublicTenantQuery()
  @ApiOperation({ summary: 'Get public activity detail by tenant' })
  findPublicDetail(@Param('id', ParseIntPipe) id: number, @Query('tenantId') tenantId?: string) {
    return this.activityService.findPublicDetail(Number(tenantId || '0'), id);
  }
}

@ApiTags('Activity User')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('activities')
export class ActivityUserController {
  constructor(private readonly activityService: ActivityService) {}

  @Get('my/public')
  @ApiOperation({ summary: 'Get public activities with current user registration state' })
  findPublicListForUser(@TenantId() tenantId: number, @CurrentUser('id') userId: number) {
    return this.activityService.findPublicList(tenantId, userId);
  }

  @Get('my/public/:id')
  @ApiOperation({ summary: 'Get public activity detail with current user registration state' })
  findPublicDetailForUser(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.activityService.findPublicDetail(tenantId, id, userId);
  }

  @Post(':id/register')
  @ApiOperation({ summary: 'Register current user for activity' })
  register(@TenantId() tenantId: number, @CurrentUser('id') userId: number, @Param('id', ParseIntPipe) id: number) {
    return this.activityService.register(tenantId, userId, id);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Cancel current user activity registration' })
  cancel(@TenantId() tenantId: number, @CurrentUser('id') userId: number, @Param('id', ParseIntPipe) id: number) {
    return this.activityService.cancelRegistration(tenantId, userId, id);
  }

  @Post(':id/pay')
  @ApiOperation({ summary: 'Mock pay current user activity registration' })
  pay(@TenantId() tenantId: number, @CurrentUser('id') userId: number, @Param('id', ParseIntPipe) id: number) {
    return this.activityService.payRegistration(tenantId, userId, id);
  }
}

@ApiTags('Activities')
@ApiBearerAuth()
@UseGuards(OwnerAuthGuard)
@Controller('activities')
export class ActivityOwnerController {
  constructor(private readonly activityService: ActivityService) {}

  @Get()
  @ApiOperation({ summary: 'Get owner activities' })
  findOwnerList(@TenantId() tenantId: number, @Query() query: QueryActivityDto) {
    return this.activityService.findOwnerList(tenantId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get owner activity detail' })
  findOwnerDetail(@TenantId() tenantId: number, @Param('id', ParseIntPipe) id: number) {
    return this.activityService.findOwnerDetail(tenantId, id);
  }

  @Get(':id/registrations')
  @ApiOperation({ summary: 'Get owner activity registrations' })
  findOwnerRegistrations(@TenantId() tenantId: number, @Param('id', ParseIntPipe) id: number) {
    return this.activityService.findOwnerRegistrations(tenantId, id);
  }

  @Put(':id/registrations/:registrationId/review')
  @ApiOperation({ summary: 'Review owner activity registration' })
  reviewRegistration(
    @TenantId() tenantId: number,
    @CurrentUser('id') ownerUserId: number,
    @Param('id', ParseIntPipe) id: number,
    @Param('registrationId', ParseIntPipe) registrationId: number,
    @Body() body: ReviewActivityRegistrationDto,
  ) {
    return this.activityService.reviewRegistration(tenantId, id, registrationId, ownerUserId, body);
  }

  @Put(':id/registrations/:registrationId/complete')
  @ApiOperation({ summary: 'Mark owner activity registration as completed' })
  completeRegistration(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Param('registrationId', ParseIntPipe) registrationId: number,
  ) {
    return this.activityService.completeRegistration(tenantId, id, registrationId);
  }

  @Post()
  @ApiOperation({ summary: 'Create owner activity' })
  create(@TenantId() tenantId: number, @Body() body: UpsertActivityDto) {
    return this.activityService.create(tenantId, body);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update owner activity' })
  update(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateActivityDto,
  ) {
    return this.activityService.update(tenantId, id, body);
  }

  @Put(':id/status')
  @ApiOperation({ summary: 'Update owner activity status' })
  updateStatus(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateActivityStatusDto,
  ) {
    return this.activityService.updateStatus(tenantId, id, body.status);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Disable owner activity' })
  remove(@TenantId() tenantId: number, @Param('id', ParseIntPipe) id: number) {
    return this.activityService.remove(tenantId, id);
  }
}
