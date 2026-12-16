import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class QueryScheduleSeriesRuleDto {
  @ApiPropertyOptional({ description: 'course id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  courseId?: number;

  @ApiPropertyOptional({ description: 'coach id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  coachId?: number;

  @ApiPropertyOptional({ description: 'status' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'page', default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({ description: 'page size', default: 20 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  pageSize?: number = 20;
}

export class CreateScheduleSeriesRuleDto {
  @ApiPropertyOptional({ description: 'rule name' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'course id' })
  @IsInt()
  @Type(() => Number)
  courseId: number;

  @ApiPropertyOptional({ description: 'coach id' })
  @IsInt()
  @Type(() => Number)
  coachId: number;

  @ApiPropertyOptional({ description: 'resource id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  resourceId?: number;

  @ApiPropertyOptional({ description: 'start date' })
  @IsDateString()
  startDate: string;

  @ApiPropertyOptional({ description: 'end date' })
  @IsDateString()
  endDate: string;

  @ApiPropertyOptional({ description: 'weekdays, comma separated like 1,3,5' })
  @IsString()
  weekdays: string;

  @ApiPropertyOptional({ description: 'start time HH:mm' })
  @IsString()
  startTime: string;

  @ApiPropertyOptional({ description: 'end time HH:mm' })
  @IsString()
  endTime: string;

  @ApiPropertyOptional({ description: 'location' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ description: 'max students' })
  @IsInt()
  @Type(() => Number)
  maxStudents: number;
}

export class UpdateScheduleSeriesRuleDto {
  @ApiPropertyOptional({ description: 'rule name' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'coach id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  coachId?: number;

  @ApiPropertyOptional({ description: 'resource id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  resourceId?: number;

  @ApiPropertyOptional({ description: 'location' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ description: 'max students' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  maxStudents?: number;

  @ApiPropertyOptional({ description: 'status' })
  @IsOptional()
  @IsString()
  status?: 'ACTIVE' | 'PAUSED' | 'ENDED';
}

export class CreateScheduleExceptionDto {
  @ApiPropertyOptional({ description: 'rule id' })
  @IsInt()
  @Type(() => Number)
  seriesRuleId: number;

  @ApiPropertyOptional({ description: 'schedule id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  scheduleId?: number;

  @ApiPropertyOptional({ description: 'target date' })
  @IsDateString()
  targetDate: string;

  @ApiPropertyOptional({ description: 'action type' })
  @IsString()
  actionType: 'CANCEL' | 'RESCHEDULE' | 'SUBSTITUTE' | 'CHANGE_RESOURCE';

  @ApiPropertyOptional({ description: 'new coach id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  newCoachId?: number;

  @ApiPropertyOptional({ description: 'new resource id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  newResourceId?: number;

  @ApiPropertyOptional({ description: 'new start time' })
  @IsOptional()
  @IsDateString()
  newStartTime?: string;

  @ApiPropertyOptional({ description: 'new end time' })
  @IsOptional()
  @IsDateString()
  newEndTime?: string;

  @ApiPropertyOptional({ description: 'reason' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class UpdateScheduleExceptionDto {
  @ApiPropertyOptional({ description: 'action type' })
  @IsOptional()
  @IsString()
  actionType?: 'CANCEL' | 'RESCHEDULE' | 'SUBSTITUTE' | 'CHANGE_RESOURCE';

  @ApiPropertyOptional({ description: 'new coach id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  newCoachId?: number;

  @ApiPropertyOptional({ description: 'new resource id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  newResourceId?: number;

  @ApiPropertyOptional({ description: 'new start time' })
  @IsOptional()
  @IsDateString()
  newStartTime?: string;

  @ApiPropertyOptional({ description: 'new end time' })
  @IsOptional()
  @IsDateString()
  newEndTime?: string;

  @ApiPropertyOptional({ description: 'reason' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class PreviewScheduleSeriesRuleChangeDto {
  @ApiPropertyOptional({ description: 'preview action type' })
  @IsString()
  actionType!: 'PAUSE' | 'RESUME' | 'CREATE_EXCEPTION' | 'UPDATE_EXCEPTION' | 'REMOVE_EXCEPTION';

  @ApiPropertyOptional({ description: 'exception id for update/remove' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  exceptionId?: number;

  @ApiPropertyOptional({ description: 'schedule id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  scheduleId?: number;

  @ApiPropertyOptional({ description: 'target date' })
  @IsOptional()
  @IsDateString()
  targetDate?: string;

  @ApiPropertyOptional({ description: 'exception action type' })
  @IsOptional()
  @IsString()
  exceptionActionType?: 'CANCEL' | 'RESCHEDULE' | 'SUBSTITUTE' | 'CHANGE_RESOURCE';

  @ApiPropertyOptional({ description: 'new coach id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  newCoachId?: number;

  @ApiPropertyOptional({ description: 'new resource id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  newResourceId?: number;

  @ApiPropertyOptional({ description: 'new start time' })
  @IsOptional()
  @IsDateString()
  newStartTime?: string;

  @ApiPropertyOptional({ description: 'new end time' })
  @IsOptional()
  @IsDateString()
  newEndTime?: string;

  @ApiPropertyOptional({ description: 'reason' })
  @IsOptional()
  @IsString()
  reason?: string;
}
