import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class QueryCourseDto {
  @ApiPropertyOptional({ description: 'keyword' })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: 'course type' })
  @IsOptional()
  @IsString()
  type?: string;

  @ApiPropertyOptional({ description: 'status' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  status?: number;

  @ApiPropertyOptional({ description: 'coach id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  coachId?: number;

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

export class CreateCourseDto {
  @ApiProperty({ description: 'course name' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ description: 'course description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'cover image url' })
  @IsOptional()
  @IsString()
  coverImage?: string;

  @ApiProperty({ description: 'duration in minutes' })
  @IsInt()
  @Min(15)
  @Type(() => Number)
  duration: number;

  @ApiProperty({ description: 'max students' })
  @IsInt()
  @Min(1)
  @Type(() => Number)
  maxStudents: number;

  @ApiProperty({ description: 'price' })
  @IsNumber()
  @Type(() => Number)
  price: number;

  @ApiProperty({ description: 'course type' })
  @IsString()
  type: string;

  @ApiPropertyOptional({ description: 'difficulty', default: 1 })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  difficulty?: number;

  @ApiPropertyOptional({ description: 'default coach id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  coachId?: number;

  @ApiPropertyOptional({ description: 'allowed coach ids' })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @Type(() => Number)
  allowedCoachIds?: number[];
}

export class UpdateCourseDto {
  @ApiPropertyOptional({ description: 'course name' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'course type' })
  @IsOptional()
  @IsString()
  type?: string;

  @ApiPropertyOptional({ description: 'course description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'cover image url' })
  @IsOptional()
  @IsString()
  coverImage?: string;

  @ApiPropertyOptional({ description: 'duration in minutes' })
  @IsOptional()
  @IsInt()
  @Min(15)
  @Type(() => Number)
  duration?: number;

  @ApiPropertyOptional({ description: 'max students' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  maxStudents?: number;

  @ApiPropertyOptional({ description: 'price' })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  price?: number;

  @ApiPropertyOptional({ description: 'difficulty' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  difficulty?: number;

  @ApiPropertyOptional({ description: 'default coach id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  coachId?: number;

  @ApiPropertyOptional({ description: 'allowed coach ids' })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @Type(() => Number)
  allowedCoachIds?: number[];

  @ApiPropertyOptional({ description: 'status' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  status?: number;
}

export class QueryScheduleDto {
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

  @ApiPropertyOptional({ description: 'resource id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  resourceId?: number;

  @ApiPropertyOptional({ description: 'start date' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'end date' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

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

  @ApiPropertyOptional({ description: 'page size', default: 50 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  pageSize?: number = 50;
}

export class QueryScheduleDashboardDto {
  @ApiPropertyOptional({ description: 'start date' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'end date' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({ description: 'coach id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  coachId?: number;

  @ApiPropertyOptional({ description: 'course id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  courseId?: number;

  @ApiPropertyOptional({ description: 'resource id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  resourceId?: number;
}

export class QueryScheduleTimelineDto extends QueryScheduleDashboardDto {
  @ApiPropertyOptional({ description: 'view mode day|week', default: 'week' })
  @IsOptional()
  @IsString()
  view?: 'day' | 'week' = 'week';

  @ApiPropertyOptional({ description: 'anchor date' })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({ description: 'schedule status' })
  @IsOptional()
  @IsString()
  status?: string;
}

export class QueryScheduleConflictDto extends QueryScheduleDashboardDto {
  @ApiPropertyOptional({ description: 'conflict type COACH|RESOURCE' })
  @IsOptional()
  @IsString()
  type?: 'COACH' | 'RESOURCE';

  @ApiPropertyOptional({ description: 'only unresolved conflicts', default: true })
  @IsOptional()
  @IsBoolean()
  unresolvedOnly?: boolean = true;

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

export class CreateScheduleDto {
  @ApiProperty({ description: 'course id' })
  @IsInt()
  @Type(() => Number)
  courseId: number;

  @ApiProperty({ description: 'coach id' })
  @IsInt()
  @Type(() => Number)
  coachId: number;

  @ApiProperty({ description: 'start time' })
  @IsDateString()
  startTime: string;

  @ApiProperty({ description: 'end time' })
  @IsDateString()
  endTime: string;

  @ApiPropertyOptional({ description: 'location' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ description: 'resource id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  resourceId?: number;

  @ApiPropertyOptional({ description: 'max students' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  maxStudents?: number;
}

export class BatchCreateScheduleDto {
  @ApiProperty({ description: 'course id' })
  @IsInt()
  @Type(() => Number)
  courseId: number;

  @ApiProperty({ description: 'coach id' })
  @IsInt()
  @Type(() => Number)
  coachId: number;

  @ApiProperty({ description: 'date list' })
  @IsArray()
  @IsDateString({}, { each: true })
  dates: string[];

  @ApiProperty({ description: 'start time HH:mm' })
  @IsString()
  startTime: string;

  @ApiProperty({ description: 'end time HH:mm' })
  @IsString()
  endTime: string;

  @ApiPropertyOptional({ description: 'location' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ description: 'resource id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  resourceId?: number;

  @ApiPropertyOptional({ description: 'max students' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  maxStudents?: number;
}

export class UpdateScheduleDto {
  @ApiPropertyOptional({ description: 'coach id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  coachId?: number;

  @ApiPropertyOptional({ description: 'start time' })
  @IsOptional()
  @IsDateString()
  startTime?: string;

  @ApiPropertyOptional({ description: 'end time' })
  @IsOptional()
  @IsDateString()
  endTime?: string;

  @ApiPropertyOptional({ description: 'location' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ description: 'resource id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  resourceId?: number;

  @ApiPropertyOptional({ description: 'max students' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  maxStudents?: number;

  @ApiPropertyOptional({ description: 'status' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'apply scope' })
  @IsOptional()
  @IsString()
  applyScope?: 'single' | 'future' | 'series';

  @ApiPropertyOptional({ description: 'reason' })
  @IsOptional()
  @IsString()
  reason?: string;

  @ApiPropertyOptional({ description: 'action type' })
  @IsOptional()
  @IsString()
  actionType?: 'RESCHEDULE' | 'SUBSTITUTE';
}

export class PreviewScheduleChangeDto {
  @ApiProperty({ description: 'action type' })
  @IsString()
  actionType!: 'RESCHEDULE' | 'SUBSTITUTE' | 'SUSPEND';

  @ApiPropertyOptional({ description: 'coach id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  coachId?: number;

  @ApiPropertyOptional({ description: 'start time' })
  @IsOptional()
  @IsDateString()
  startTime?: string;

  @ApiPropertyOptional({ description: 'end time' })
  @IsOptional()
  @IsDateString()
  endTime?: string;

  @ApiPropertyOptional({ description: 'location' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ description: 'resource id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  resourceId?: number;

  @ApiPropertyOptional({ description: 'max students' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  maxStudents?: number;

  @ApiPropertyOptional({ description: 'apply scope' })
  @IsOptional()
  @IsString()
  applyScope?: 'single' | 'future' | 'series';

  @ApiPropertyOptional({ description: 'reason' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class SuspendScheduleDto {
  @ApiPropertyOptional({ description: 'apply scope' })
  @IsOptional()
  @IsString()
  applyScope?: 'single' | 'future' | 'series';

  @ApiPropertyOptional({ description: 'reason' })
  @IsOptional()
  @IsString()
  reason?: string;
}
