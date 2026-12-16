/**
 * 意见反馈控制器
 */
import {
  Controller, Get, Post, Put, Body, Param, Query, UseGuards, ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { FeedbackService } from './feedback.service';
import { OwnerAuthGuard } from '../../common/guards/owner-auth.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('意见反馈')
@ApiBearerAuth()
@Controller('feedback')
export class FeedbackController {
  constructor(private readonly feedbackService: FeedbackService) {}

  // ==================== C端 ====================

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '提交反馈' })
  create(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Body() body: { type: string; content: string; images?: string; contact?: string },
  ) {
    return this.feedbackService.create({
      tenantId: tenantId || undefined,
      userId,
      ...body,
    });
  }

  @Get('my')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '我的反馈列表' })
  getMyFeedbacks(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
  ) {
    return this.feedbackService.getMyFeedbacks(userId, tenantId || undefined);
  }

  // ==================== B端 ====================

  @Get()
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: '获取反馈列表（B端）' })
  getFeedbacks(
    @TenantId() tenantId: number,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('status') status?: string,
    @Query('type') type?: string,
    @Query('keyword') keyword?: string,
  ) {
    return this.feedbackService.getFeedbacks(tenantId, {
      page: page ? +page : 1,
      pageSize: pageSize ? +pageSize : 20,
      status: status !== undefined ? +status : undefined,
      type,
      keyword,
    });
  }

  @Get('stats')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: '反馈统计（B端）' })
  getStats(@TenantId() tenantId: number) {
    return this.feedbackService.getStats(tenantId);
  }

  @Get(':id')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: '获取反馈详情（B端）' })
  getDetail(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.feedbackService.getDetail(tenantId, id);
  }

  @Post(':id/reply')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: '回复反馈（B端）' })
  reply(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') repliedBy: number,
    @Body('reply') reply: string,
  ) {
    return this.feedbackService.reply(tenantId, id, repliedBy, reply);
  }

  @Put(':id/status')
  @UseGuards(OwnerAuthGuard)
  @ApiOperation({ summary: '更新反馈状态（B端）' })
  updateStatus(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body('status') status: number,
  ) {
    return this.feedbackService.updateStatus(tenantId, id, status);
  }
}
