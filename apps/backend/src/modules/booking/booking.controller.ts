/**
 * 文件路径: src/modules/booking/booking.controller.ts
 * 功能: 预约管理控制器
 */

import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { BookingService } from './booking.service';
import { QueryBookingDto, CreateBookingDto, CancelBookingDto, VerifyBookingDto } from './dto';
import { StaffAuthGuard } from '../../common/guards/staff-auth.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('预约管理')
@ApiBearerAuth()
@Controller('booking')
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  @Get()
  @UseGuards(StaffAuthGuard)
  @ApiOperation({ summary: '获取预约列表' })
  async findAll(
    @TenantId() tenantId: number,
    @Query() query: QueryBookingDto,
    @CurrentUser() user?: { role?: string; storeId?: number },
  ) {
    // 店长只能看本店：强制覆盖 query 里的 storeId
    const effectiveQuery =
      user?.role === 'MANAGER' ? { ...query, storeId: user.storeId ?? -1 } : query;
    return this.bookingService.findAll(tenantId, effectiveQuery);
  }

  @Get('today-stats')
  @UseGuards(StaffAuthGuard)
  @ApiOperation({ summary: '获取今日预约统计' })
  async getTodayStats(@TenantId() tenantId: number) {
    return this.bookingService.getTodayStats(tenantId);
  }

  @Get('my')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '获取我的预约' })
  async getMyBookings(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Query('status') status?: string
  ) {
    return this.bookingService.getUserBookings(tenantId, userId, status);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '获取预约详情' })
  async findOne(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
    @CurrentUser('role') role: string
  ) {
    return this.bookingService.findOne(tenantId, id, userId, role);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '创建预约' })
  async create(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Body() dto: CreateBookingDto
  ) {
    return this.bookingService.create(tenantId, userId, dto);
  }

  @Put(':id/cancel')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '取消预约' })
  async cancel(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
    @CurrentUser('role') role: string,
    @Body() dto: CancelBookingDto
  ) {
    const isAdmin = ['OWNER', 'COACH'].includes(role);
    return this.bookingService.cancel(tenantId, id, userId, dto, isAdmin);
  }

  @Post('verify')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '核销预约' })
  async verify(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Body() dto: VerifyBookingDto
  ) {
    return this.bookingService.verify(tenantId, dto, userId);
  }

  @Put(':id/no-show')
  @UseGuards(StaffAuthGuard)
  @ApiOperation({ summary: '标记缺席' })
  async markNoShow(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.bookingService.markNoShow(tenantId, id);
  }

  @Put(':id/complete')
  @UseGuards(StaffAuthGuard)
  @ApiOperation({ summary: '标记完成' })
  async markComplete(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.bookingService.markComplete(tenantId, id);
  }
}
