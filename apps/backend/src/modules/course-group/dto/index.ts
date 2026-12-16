import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export const COURSE_GROUP_RULE_STATUSES = ['ACTIVE', 'DISABLED'] as const;
export type CourseGroupRuleStatusValue = (typeof COURSE_GROUP_RULE_STATUSES)[number];

export const COURSE_GROUP_SESSION_STATUSES = ['PENDING', 'SUCCESS', 'FAILED', 'CANCELLED'] as const;
export type CourseGroupSessionStatusValue = (typeof COURSE_GROUP_SESSION_STATUSES)[number];

export class UpsertCourseGroupRuleDto {
  @ApiPropertyOptional({ description: 'Course id' })
  @IsInt()
  @Min(1)
  @Type(() => Number)
  courseId!: number;

  @ApiPropertyOptional({ description: 'Group price in cents' })
  @IsInt()
  @Min(0)
  @Type(() => Number)
  groupPriceCents!: number;

  @ApiPropertyOptional({ description: 'Required participants' })
  @IsInt()
  @Min(2)
  @Max(100)
  @Type(() => Number)
  requiredParticipants!: number;

  @ApiPropertyOptional({ description: 'Valid minutes after session created' })
  @IsInt()
  @Min(1)
  @Max(60 * 24 * 30)
  @Type(() => Number)
  validMinutes!: number;

  @ApiPropertyOptional({ description: 'Maximum successful groups. Empty means unlimited' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  maxGroups?: number;

  @ApiPropertyOptional({ description: 'Status' })
  @IsOptional()
  @IsIn(COURSE_GROUP_RULE_STATUSES)
  status?: CourseGroupRuleStatusValue;
}

export class UpdateCourseGroupRuleDto extends UpsertCourseGroupRuleDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  courseId!: number;
}

export class UpdateCourseGroupRuleStatusDto {
  @ApiPropertyOptional({ description: 'Status' })
  @IsIn(COURSE_GROUP_RULE_STATUSES)
  status!: CourseGroupRuleStatusValue;
}

export class QueryCourseGroupRuleDto {
  @ApiPropertyOptional({ description: 'Course id' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  courseId?: number;

  @ApiPropertyOptional({ description: 'Status' })
  @IsOptional()
  @IsIn(COURSE_GROUP_RULE_STATUSES)
  status?: CourseGroupRuleStatusValue;
}

export class QueryCourseGroupSessionDto {
  @ApiPropertyOptional({ description: 'Course id' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  courseId?: number;

  @ApiPropertyOptional({ description: 'Session status' })
  @IsOptional()
  @IsIn(COURSE_GROUP_SESSION_STATUSES)
  status?: CourseGroupSessionStatusValue;
}

export class CancelCourseGroupSessionDto {
  @ApiPropertyOptional({ description: 'Cancel reason' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class QueryPlatformCourseGroupReportDto {
  @ApiPropertyOptional({ description: 'Tenant id' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  tenantId?: number;

  @ApiPropertyOptional({ description: 'Start date' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'End date' })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}
