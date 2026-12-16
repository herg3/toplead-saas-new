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
