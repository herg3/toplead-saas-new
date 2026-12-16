import { Body, Controller, Get, Param, ParseIntPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OwnerAuthGuard } from '../../common/guards/owner-auth.guard';
import { PlatformAuthGuard } from '../../common/guards/platform-auth.guard';
import { parseRequiredTenantId } from '../../common/utils/tenant-id.util';
import { CourseGroupService } from './course-group.service';
import {
  CancelCourseGroupSessionDto,
  QueryCourseGroupRuleDto,
  QueryCourseGroupSessionDto,
  QueryPlatformCourseGroupReportDto,
  UpdateCourseGroupRuleDto,
  UpdateCourseGroupRuleStatusDto,
  UpsertCourseGroupRuleDto,
} from './dto';

@ApiTags('Course Group Public')
@Controller('course-group-public')
export class CourseGroupPublicController {
  constructor(private readonly courseGroupService: CourseGroupService) {}

  @Get('courses/:courseId/rule')
  @ApiOperation({ summary: 'Get public course active group rule by tenant' })
  findCourseRule(
    @Param('courseId', ParseIntPipe) courseId: number,
    @Query('tenantId') tenantId?: string,
  ) {
    return this.courseGroupService.findPublicCourseRule(parseRequiredTenantId(tenantId), courseId);
  }
}

@ApiTags('Course Group Rules')
@ApiBearerAuth()
@UseGuards(OwnerAuthGuard)
@Controller('course-group-rules')
export class CourseGroupOwnerRuleController {
  constructor(private readonly courseGroupService: CourseGroupService) {}

  @Get()
  @ApiOperation({ summary: 'Get owner course group rules' })
  findRules(@TenantId() tenantId: number, @Query() query: QueryCourseGroupRuleDto) {
    return this.courseGroupService.findOwnerRules(tenantId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get owner course group rule detail' })
  findRule(@TenantId() tenantId: number, @Param('id', ParseIntPipe) id: number) {
    return this.courseGroupService.findOwnerRule(tenantId, id);
  }

  @Post()
  @ApiOperation({ summary: 'Create owner course group rule' })
  createRule(@TenantId() tenantId: number, @Body() body: UpsertCourseGroupRuleDto) {
    return this.courseGroupService.createRule(tenantId, body);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update owner course group rule' })
  updateRule(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateCourseGroupRuleDto,
  ) {
    return this.courseGroupService.updateRule(tenantId, id, body);
  }

  @Put(':id/status')
  @ApiOperation({ summary: 'Update owner course group rule status' })
  updateRuleStatus(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateCourseGroupRuleStatusDto,
  ) {
    return this.courseGroupService.updateRuleStatus(tenantId, id, body.status);
  }
}

@ApiTags('Course Group Owner Sessions')
@ApiBearerAuth()
@UseGuards(OwnerAuthGuard)
@Controller('course-group-sessions/owner')
export class CourseGroupOwnerSessionController {
  constructor(private readonly courseGroupService: CourseGroupService) {}

  @Get()
  @ApiOperation({ summary: 'Get owner course group sessions' })
  findOwnerSessions(@TenantId() tenantId: number, @Query() query: QueryCourseGroupSessionDto) {
    return this.courseGroupService.findOwnerSessions(tenantId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get owner course group session detail' })
  findOwnerSession(@TenantId() tenantId: number, @Param('id', ParseIntPipe) id: number) {
    return this.courseGroupService.findOwnerSession(tenantId, id);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Cancel owner course group session' })
  cancelOwnerSession(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: CancelCourseGroupSessionDto,
  ) {
    return this.courseGroupService.cancelSession(tenantId, id, body.reason);
  }
}

@ApiTags('Course Group User')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('course-group-sessions')
export class CourseGroupUserController {
  constructor(private readonly courseGroupService: CourseGroupService) {}

  @Get('courses/:courseId/rule')
  @ApiOperation({ summary: 'Get current course active group rule' })
  findCourseRule(@TenantId() tenantId: number, @Param('courseId', ParseIntPipe) courseId: number) {
    return this.courseGroupService.findPublicCourseRule(tenantId, courseId);
  }

  @Post('courses/:courseId')
  @ApiOperation({ summary: 'Create current user course group session' })
  createSession(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('courseId', ParseIntPipe) courseId: number,
  ) {
    return this.courseGroupService.createSession(tenantId, userId, courseId);
  }

  @Get('my')
  @ApiOperation({ summary: 'Get current user course group sessions' })
  findMySessions(@TenantId() tenantId: number, @CurrentUser('id') userId: number) {
    return this.courseGroupService.findMySessions(tenantId, userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get course group session detail' })
  findSession(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Query('courseId') courseId?: string,
  ) {
    return this.courseGroupService.findUserSession(tenantId, userId, id, courseId ? Number(courseId) : undefined);
  }

  @Post(':id/join')
  @ApiOperation({ summary: 'Join current user course group session through mock payment' })
  joinSession(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.courseGroupService.joinSession(tenantId, userId, id);
  }
}

@ApiTags('Course Group Entitlements')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('course-group-entitlements')
export class CourseGroupEntitlementController {
  constructor(private readonly courseGroupService: CourseGroupService) {}

  @Get('my')
  @ApiOperation({ summary: 'Get current user available course entitlements' })
  findMyEntitlements(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query('courseId') courseId?: string,
  ) {
    return this.courseGroupService.findMyEntitlements(
      tenantId,
      userId,
      courseId ? Number(courseId) : undefined,
    );
  }
}

@ApiTags('Course Group Platform')
@ApiBearerAuth()
@UseGuards(PlatformAuthGuard)
@Controller('platform/course-groups')
export class CourseGroupPlatformController {
  constructor(private readonly courseGroupService: CourseGroupService) {}

  @Get('report')
  @ApiOperation({ summary: 'Get platform course group audit report' })
  findReport(@Query() query: QueryPlatformCourseGroupReportDto) {
    return this.courseGroupService.findPlatformReport(query);
  }
}
