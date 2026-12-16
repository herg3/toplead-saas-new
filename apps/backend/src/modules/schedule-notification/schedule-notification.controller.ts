import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OwnerAuthGuard } from '../../common/guards/owner-auth.guard';
import { QueryScheduleNotificationDto } from './dto';
import { ScheduleNotificationService } from './schedule-notification.service';

@ApiTags('schedule-notification')
@Controller('schedule-notification')
export class ScheduleNotificationController {
  constructor(
    private readonly scheduleNotificationService: ScheduleNotificationService,
  ) {}

  @Get()
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List schedule notification tasks for owner' })
  async findAll(
    @TenantId() tenantId: number,
    @Query() query: QueryScheduleNotificationDto,
  ) {
    return this.scheduleNotificationService.findAll(tenantId, query);
  }

  @Get('my')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List my schedule notification tasks' })
  async findMy(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query() query: QueryScheduleNotificationDto,
  ) {
    return this.scheduleNotificationService.findMy(tenantId, userId, query);
  }

  @Put(':id/read')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Mark notification task as read' })
  async markAsRead(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.scheduleNotificationService.markAsRead(tenantId, userId, id);
  }
}
