import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

export const ACTIVITY_THRESHOLD_TYPES = [
  'NONE',
  'ACTIVE_MEMBER_CARD',
  'CARD_TEMPLATE',
  'TRAINING_COUNT',
] as const;

export type ActivityThresholdType = (typeof ACTIVITY_THRESHOLD_TYPES)[number];

export const ACTIVITY_APPROVAL_MODES = ['AUTO', 'MANUAL'] as const;

export type ActivityApprovalMode = (typeof ACTIVITY_APPROVAL_MODES)[number];

export const ACTIVITY_REVIEW_ACTIONS = ['APPROVE', 'REJECT'] as const;

export type ActivityReviewAction = (typeof ACTIVITY_REVIEW_ACTIONS)[number];

export class UpsertActivityDto {
  @ApiPropertyOptional({ description: 'Activity title' })
  @IsString()
  title!: string;

  @ApiPropertyOptional({ description: 'Activity cover image' })
  @IsOptional()
  @IsString()
  @Matches(/^(https?:\/\/|\/uploads\/).+/i, { message: 'coverImage must be a valid URL or upload path' })
  coverImage?: string;

  @ApiPropertyOptional({ description: 'Activity description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Activity start time' })
  @IsOptional()
  @IsDateString()
  startTime?: string;

  @ApiPropertyOptional({ description: 'Activity end time' })
  @IsOptional()
  @IsDateString()
  endTime?: string;

  @ApiPropertyOptional({ description: 'Registration start time' })
  @IsOptional()
  @IsDateString()
  registrationStartTime?: string;

  @ApiPropertyOptional({ description: 'Registration end time' })
  @IsOptional()
  @IsDateString()
  registrationEndTime?: string;

  @ApiPropertyOptional({ description: 'Registration threshold type' })
  @IsOptional()
  @IsIn(ACTIVITY_THRESHOLD_TYPES)
  thresholdType?: ActivityThresholdType;

  @ApiPropertyOptional({ description: 'Threshold config object' })
  @IsOptional()
  @IsObject()
  thresholdConfig?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Maximum participants. Empty means unlimited' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  maxParticipants?: number;

  @ApiPropertyOptional({ description: 'Approval mode: AUTO or MANUAL' })
  @IsOptional()
  @IsIn(ACTIVITY_APPROVAL_MODES)
  approvalMode?: ActivityApprovalMode;

  @ApiPropertyOptional({ description: 'Whether activity registration requires payment' })
  @IsOptional()
  @IsBoolean()
  paymentRequired?: boolean;

  @ApiPropertyOptional({ description: 'Activity price in cents' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Type(() => Number)
  priceCents?: number;

  @ApiPropertyOptional({ description: 'Sort order' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  sortOrder?: number;

  @ApiPropertyOptional({ description: 'Status: 0 disabled, 1 enabled' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1)
  @Type(() => Number)
  status?: number;
}

export class UpdateActivityDto extends UpsertActivityDto {
  @IsOptional()
  @IsString()
  title!: string;
}

export class UpdateActivityStatusDto {
  @ApiPropertyOptional({ description: 'Status: 0 disabled, 1 enabled' })
  @IsInt()
  @Min(0)
  @Max(1)
  @Type(() => Number)
  status!: number;
}

export class QueryActivityDto {
  @ApiPropertyOptional({ description: 'Status filter' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1)
  @Type(() => Number)
  status?: number;

  @ApiPropertyOptional({ description: 'Keyword filter' })
  @IsOptional()
  @IsString()
  keyword?: string;
}

export class ReviewActivityRegistrationDto {
  @ApiPropertyOptional({ description: 'Review action' })
  @IsIn(ACTIVITY_REVIEW_ACTIONS)
  action!: ActivityReviewAction;

  @ApiPropertyOptional({ description: 'Review note or reject reason' })
  @IsOptional()
  @IsString()
  reviewNote?: string;
}
