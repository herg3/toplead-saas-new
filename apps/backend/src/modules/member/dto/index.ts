/**
 * 文件路径: src/modules/member/dto/index.ts
 * 功能: 会员模块 DTO 定义
 */

import { IsString, IsOptional, IsInt, IsEnum, IsDateString, Min, Max, IsArray, IsIn, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// ==================== 查询 DTO ====================

export class QueryMemberDto {
  @ApiPropertyOptional({ description: '搜索关键词(姓名/手机号)' })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: '会员状态: ACTIVE/INACTIVE' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: '会员卡状态: 0已用完 1正常 2已过期 3已退款' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  cardStatus?: number;

  @ApiPropertyOptional({ description: '是否有会员卡' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  hasCard?: number; // 1有 0无

  @ApiPropertyOptional({ description: '即将过期(天数内)' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  expiringDays?: number;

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

// ==================== 会员卡 DTO ====================

export class CreateMemberCardDto {
  @ApiProperty({ description: '用户ID' })
  @IsInt()
  @Type(() => Number)
  userId: number;

  @ApiProperty({ description: '卡模板ID' })
  @IsInt()
  @Type(() => Number)
  templateId: number;

  @ApiPropertyOptional({ description: '销售教练ID；不填表示无归属' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  salesCoachId?: number;

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  remark?: string;
}

export class PurchaseMemberCardDto {
  @ApiProperty({ description: '卡模板ID' })
  @IsInt()
  @Type(() => Number)
  templateId: number;

  @ApiPropertyOptional({ description: '教练售卡码' })
  @IsOptional()
  @IsString()
  saleCode?: string;

  @ApiPropertyOptional({ description: '支付方式' })
  @IsOptional()
  @IsString()
  paymentMethod?: string;

  @ApiPropertyOptional({ description: '前端展示金额，仅用于模拟支付记录，不作为销售金额来源' })
  @IsOptional()
  amount?: number;
}

export class UpdateMemberCardDto {
  @ApiPropertyOptional({ description: '剩余次数' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  remainingTimes?: number;

  @ApiPropertyOptional({ description: '过期时间' })
  @IsOptional()
  @IsDateString()
  expiredAt?: string;

  @ApiPropertyOptional({ description: '状态: 0已用完 1正常 2已过期 3已退款' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  status?: number;
}

// ==================== 会员信息 DTO ====================

export class UpdateMemberDto {
  @ApiPropertyOptional({ description: '昵称' })
  @IsOptional()
  @IsString()
  nickname?: string;

  @ApiPropertyOptional({ description: '头像URL' })
  @IsOptional()
  @IsString()
  avatar?: string;

  @ApiPropertyOptional({ description: '性别: 0未知 1男 2女' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  gender?: number;

  @ApiPropertyOptional({ description: '生日' })
  @IsOptional()
  @IsDateString()
  birthday?: string;
}

// ==================== 分配教练 DTO ====================

export class AssignCoachDto {
  @ApiProperty({ description: '会员用户ID' })
  @IsInt()
  @Type(() => Number)
  memberId: number;

  @ApiProperty({ description: '教练ID' })
  @IsInt()
  @Type(() => Number)
  coachId: number;
}

// ==================== 发送通知 DTO ====================

export class SendNotificationDto {
  @ApiProperty({ description: '会员用户ID列表' })
  @IsArray()
  @IsInt({ each: true })
  @Type(() => Number)
  memberIds: number[];

  @ApiProperty({ description: '通知类型: expiring/promotion/custom' })
  @IsString()
  type: string;

  @ApiPropertyOptional({ description: '自定义内容' })
  @IsOptional()
  @IsString()
  content?: string;
}

// ==================== 卡模板 DTO ====================

export class QueryCardTemplateDto {
  @ApiPropertyOptional({ description: '状态: 0下架 1上架' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  status?: number;

  @ApiPropertyOptional({ description: '卡类型: TIMES/DURATION/UNLIMITED' })
  @IsOptional()
  @IsString()
  type?: string;
}

export class CreateCardTemplateDto {
  @ApiProperty({ description: '模板名称' })
  @IsString()
  name: string;

  @ApiProperty({ description: '卡类型: TIMES/DURATION/UNLIMITED' })
  @IsString()
  type: string;

  @ApiProperty({ description: '价格' })
  @IsNumber()
  @Type(() => Number)
  price: number;

  @ApiPropertyOptional({ description: '原价' })
  @IsOptional()
  @Type(() => Number)
  originalPrice?: number;

  @ApiPropertyOptional({ description: '次数(次卡)' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  times?: number;

  @ApiPropertyOptional({ description: '有效天数(期限卡)' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  days?: number;

  @ApiPropertyOptional({ description: '描述' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: '寮€鍗′剑閲戞ā寮? COACH_DEFAULT/RATE/FIXED/NONE' })
  @IsOptional()
  @IsString()
  @IsIn(['COACH_DEFAULT', 'RATE', 'FIXED', 'NONE'])
  commissionMode?: string;

  @ApiPropertyOptional({ description: '寮€鍗′剑閲戞瘮渚嬶紝0.3 琛ㄧず 30%' })
  @IsOptional()
  @Type(() => Number)
  commissionRate?: number;

  @ApiPropertyOptional({ description: '寮€鍗′剑閲戝浐瀹氶噾棰?' })
  @IsOptional()
  @Type(() => Number)
  commissionAmount?: number;
}

export class UpdateCardTemplateDto {
  @ApiPropertyOptional({ description: '模板名称' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: '价格' })
  @IsOptional()
  @Type(() => Number)
  price?: number;

  @ApiPropertyOptional({ description: '原价' })
  @IsOptional()
  @Type(() => Number)
  originalPrice?: number;

  @ApiPropertyOptional({ description: '次数(次卡)' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  times?: number;

  @ApiPropertyOptional({ description: '有效天数(期限卡)' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  days?: number;

  @ApiPropertyOptional({ description: '描述' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: '状态: 0下架 1上架' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  status?: number;

  @ApiPropertyOptional({ description: '寮€鍗′剑閲戞ā寮? COACH_DEFAULT/RATE/FIXED/NONE' })
  @IsOptional()
  @IsString()
  @IsIn(['COACH_DEFAULT', 'RATE', 'FIXED', 'NONE'])
  commissionMode?: string;

  @ApiPropertyOptional({ description: '寮€鍗′剑閲戞瘮渚嬶紝0.3 琛ㄧず 30%' })
  @IsOptional()
  @Type(() => Number)
  commissionRate?: number;

  @ApiPropertyOptional({ description: '寮€鍗′剑閲戝浐瀹氶噾棰?' })
  @IsOptional()
  @Type(() => Number)
  commissionAmount?: number;
}

// ==================== 会员卡生命周期 DTO ====================

export class FreezeCardDto {
  @ApiProperty({ description: '冻结天数（1-30）' })
  @IsInt()
  @Min(1)
  @Max(30)
  @Type(() => Number)
  days: number;
}

export class RenewCardDto {
  @ApiPropertyOptional({ description: '增加次数（次卡）' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  addTimes?: number;

  @ApiPropertyOptional({ description: '延长天数（期限卡）' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  extendDays?: number;
}

export class RefundCardDto {
  @ApiPropertyOptional({ description: '退卡原因' })
  @IsOptional()
  @IsString()
  reason?: string;
}
