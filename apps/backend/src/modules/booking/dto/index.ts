/**
 * 文件路径: src/modules/booking/dto/index.ts
 * 功能: 预约模块 DTO 定义
 */

import { IsString, IsOptional, IsInt, IsDateString, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// ==================== 预约 DTO ====================

export class QueryBookingDto {
  @ApiPropertyOptional({ description: '用户ID' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  userId?: number;

  @ApiPropertyOptional({ description: '排课ID' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  scheduleId?: number;

  @ApiPropertyOptional({ description: '预约状态' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: '开始日期' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: '结束日期' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({ description: '搜索关键词(预约号/手机号)' })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: '页码', default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({ description: '每页数量', default: 20 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  pageSize?: number = 20;
}

export class CreateBookingDto {
  @ApiProperty({ description: '排课ID' })
  @IsInt()
  @Type(() => Number)
  scheduleId: number;

  @ApiPropertyOptional({ description: '会员卡ID' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  memberCardId?: number;

  @ApiPropertyOptional({ description: '课程权益ID' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  courseEntitlementId?: number;

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  remark?: string;
}

export class CancelBookingDto {
  @ApiProperty({ description: '取消原因' })
  @IsString()
  reason: string;
}

export class VerifyBookingDto {
  @ApiProperty({ description: '核销码' })
  @IsString()
  verifyCode: string;
}

// ==================== 订单/支付 DTO ====================

export class QueryOrderDto {
  @ApiPropertyOptional({ description: '用户ID' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  userId?: number;

  @ApiPropertyOptional({ description: '订单状态' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: '订单类型' })
  @IsOptional()
  @IsString()
  type?: string;

  @ApiPropertyOptional({ description: '开始日期' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: '结束日期' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({ description: '搜索关键词(订单号/手机号)' })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: '页码', default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({ description: '每页数量', default: 20 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  pageSize?: number = 20;
}

export class RefundDto {
  @ApiProperty({ description: '退款原因' })
  @IsString()
  reason: string;

  @ApiPropertyOptional({ description: '退款金额(不填则全额退款)' })
  @IsOptional()
  @Type(() => Number)
  amount?: number;
}
