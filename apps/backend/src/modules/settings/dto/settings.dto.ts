import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export class UpdateTenantInfoDto {
  @ApiPropertyOptional({ description: '门店名称' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ description: 'Logo 地址' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  logo?: string;

  @ApiPropertyOptional({ description: '联系电话' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional({ description: '门店地址' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  address?: string;

  @ApiPropertyOptional({ description: '门店简介' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ description: '营业时间描述' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  businessHours?: string;
}

export class UpdateBookingRulesDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(720)
  advanceBookingHours?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(720)
  latestBookingHours?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  dailyBookingLimit?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(500)
  weeklyBookingLimit?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  allowCancel?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(720)
  cancelDeadlineHours?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  dailyCancelLimit?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enablePenalty?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  penaltyAmount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  monthlyNoShowLimit?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(240)
  checkInAdvanceMinutes?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(240)
  lateCheckInGraceMinutes?: number;
}

export class UpdateNotificationSettingsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  bookingSuccess?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  bookingCancel?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  courseReminder?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10080)
  reminderTime?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  cardExpiring?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(365)
  cardExpiringDays?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  lowBalance?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10000)
  lowBalanceThreshold?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  promotion?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  newCourse?: boolean;
}

export class BusinessHourDayDto {
  @ApiPropertyOptional()
  @IsInt()
  @Min(0)
  @Max(6)
  dayOfWeek: number;

  @ApiPropertyOptional()
  @IsBoolean()
  enabled: boolean;

  @ApiPropertyOptional()
  @IsString()
  @Matches(TIME_PATTERN, { message: 'openTime 必须是 HH:mm 格式' })
  openTime: string;

  @ApiPropertyOptional()
  @IsString()
  @Matches(TIME_PATTERN, { message: 'closeTime 必须是 HH:mm 格式' })
  closeTime: string;
}

export class UpdateBusinessHoursDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({ type: [BusinessHourDayDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BusinessHourDayDto)
  days?: BusinessHourDayDto[];
}
