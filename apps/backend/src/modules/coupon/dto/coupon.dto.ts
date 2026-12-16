import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const POINT_REDEEM_TYPES = ['COURSE', 'MEMBER_CARD', 'ACTIVITY', 'PHYSICAL'] as const;

export class CouponRuleDto {
  @ApiProperty({ description: '规则名称' })
  @IsString()
  @MaxLength(100)
  name: string;

  @ApiProperty({ description: '规则类型' })
  @IsString()
  @MaxLength(50)
  type: string;

  @ApiPropertyOptional({ description: '规则说明' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiProperty({ description: '触发类型' })
  @IsString()
  @MaxLength(50)
  triggerType: string;

  @ApiProperty({ description: '触发阈值' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  triggerValue: number;

  @ApiProperty({ description: '优惠券类型' })
  @IsString()
  @MaxLength(50)
  couponType: string;

  @ApiProperty({ description: '优惠券面值' })
  @Type(() => Number)
  @Min(0)
  @Max(100000)
  couponValue: number;

  @ApiPropertyOptional({ description: '最低使用金额' })
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  @Max(100000)
  minOrderAmount?: number;

  @ApiProperty({ description: '有效天数' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3650)
  validDays: number;

  @ApiPropertyOptional({ description: '是否启用' })
  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;
}

export class UpdateCouponRuleDto extends CouponRuleDto {
  @ApiPropertyOptional({ description: '规则名称' })
  @IsOptional()
  name: string;

  @ApiPropertyOptional({ description: '规则类型' })
  @IsOptional()
  type: string;

  @ApiPropertyOptional({ description: '触发类型' })
  @IsOptional()
  triggerType: string;

  @ApiPropertyOptional({ description: '触发阈值' })
  @IsOptional()
  triggerValue: number;

  @ApiPropertyOptional({ description: '优惠券类型' })
  @IsOptional()
  couponType: string;

  @ApiPropertyOptional({ description: '优惠券面值' })
  @IsOptional()
  couponValue: number;

  @ApiPropertyOptional({ description: '有效天数' })
  @IsOptional()
  validDays: number;
}

export class ToggleCouponRuleDto {
  @ApiProperty({ description: '是否启用' })
  @IsBoolean()
  isEnabled: boolean;
}

export class IssueCouponDto {
  @ApiProperty({ description: '用户 ID' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  userId: number;

  @ApiPropertyOptional({ description: '规则 ID' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  ruleId?: number;

  @ApiProperty({ description: '优惠券类型' })
  @IsString()
  @MaxLength(50)
  type: string;

  @ApiProperty({ description: '优惠券面值' })
  @Type(() => Number)
  @Min(0)
  @Max(100000)
  value: number;

  @ApiPropertyOptional({ description: '最低使用金额' })
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  @Max(100000)
  minOrderAmount?: number;

  @ApiPropertyOptional({ description: '说明' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @ApiProperty({ description: '有效天数' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3650)
  validDays: number;
}

export class BatchIssueCouponDto extends IssueCouponDto {
  @ApiProperty({ description: '用户 ID 列表' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1000)
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  userIds: number[];

  @IsOptional()
  userId: number;
}

export class AdjustPointsDto {
  @ApiProperty({ description: '用户 ID' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  userId: number;

  @ApiProperty({ description: '积分变动值' })
  @Type(() => Number)
  @IsInt()
  @Min(-100000)
  @Max(100000)
  points: number;

  @ApiPropertyOptional({ description: '调整说明' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;
}

export class QueryPointRecordsDto {
  @ApiPropertyOptional({ description: 'Page number' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ description: 'Page size' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;

  @ApiPropertyOptional({ description: 'User ID' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  userId?: number;

  @ApiPropertyOptional({ description: 'Point record type' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  type?: string;

  @ApiPropertyOptional({ description: 'Direction' })
  @IsOptional()
  @IsIn(['positive', 'negative'])
  direction?: 'positive' | 'negative';
}

export class UpdatePointRewardRuleDto {
  @ApiPropertyOptional({ description: 'Awarded points' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  points?: number;

  @ApiPropertyOptional({ description: 'Per-user daily award count limit, 0 means unlimited' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  maxPerDay?: number;

  @ApiPropertyOptional({ description: 'Per-user monthly award count limit, 0 means unlimited' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  maxPerMonth?: number;

  @ApiPropertyOptional({ description: 'Per-user lifetime award count limit, 0 means unlimited' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  maxPerUser?: number;

  @ApiPropertyOptional({ description: 'Global award count limit, 0 means unlimited' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000000)
  totalLimit?: number;

  @ApiPropertyOptional({ description: 'Rule description' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @ApiPropertyOptional({ description: 'Enabled' })
  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;
}

export class QueryPointRedeemItemsDto {
  @ApiPropertyOptional({ description: 'Redeem item type' })
  @IsOptional()
  @IsIn(POINT_REDEEM_TYPES)
  type?: 'COURSE' | 'MEMBER_CARD' | 'ACTIVITY' | 'PHYSICAL';

  @ApiPropertyOptional({ description: 'Status, 1 enabled, 0 disabled' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1)
  status?: number;
}

export class UpsertPointRedeemItemDto {
  @ApiProperty({ description: 'Redeem item type' })
  @IsIn(POINT_REDEEM_TYPES)
  type: 'COURSE' | 'MEMBER_CARD' | 'ACTIVITY' | 'PHYSICAL';

  @ApiProperty({ description: 'Item name' })
  @IsString()
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ description: 'Item description' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ description: 'Cover image' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  coverImage?: string;

  @ApiProperty({ description: 'Required points' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000000)
  pointsCost: number;

  @ApiProperty({ description: 'Target business object ID' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  targetId: number;

  @ApiPropertyOptional({ description: 'Mall SKU ID for physical product' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  skuId?: number;

  @ApiPropertyOptional({ description: 'Fulfillment quantity or course uses' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  quantity?: number;

  @ApiPropertyOptional({ description: 'Total redeem stock, empty means unlimited' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000000)
  stockLimit?: number;

  @ApiPropertyOptional({ description: 'Per-user limit, 0 means unlimited' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  perUserLimit?: number;

  @ApiPropertyOptional({ description: 'Status, 1 enabled, 0 disabled' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1)
  status?: number;

  @ApiPropertyOptional({ description: 'Sort order' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  sortOrder?: number;
}

export class RedeemPointItemDto {
  @ApiPropertyOptional({ description: 'Shipping address ID for physical product' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  addressId?: number;

  @ApiPropertyOptional({ description: 'Remark' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  remark?: string;
}
