import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsInt,
  IsNumber,
  IsBoolean,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class QueryCoachDto {
  @ApiPropertyOptional({ description: 'keyword' })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: 'status' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  status?: number;

  @ApiPropertyOptional({ description: 'specialty' })
  @IsOptional()
  @IsString()
  specialty?: string;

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

export class CreateCoachDto {
  @ApiProperty({ description: 'name' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'phone' })
  @IsString()
  phone: string;

  @ApiPropertyOptional({ description: 'avatar' })
  @IsOptional()
  @IsString()
  avatar?: string;

  @ApiPropertyOptional({ description: 'specialty' })
  @IsOptional()
  @IsString()
  specialty?: string;

  @ApiPropertyOptional({ description: 'introduction' })
  @IsOptional()
  @IsString()
  introduction?: string;

  @ApiPropertyOptional({ description: 'certifications json' })
  @IsOptional()
  @IsString()
  certifications?: string;

  @ApiPropertyOptional({ description: 'commission rate', default: 0.3 })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  commissionRate?: number;
}

export class UpdateCoachDto {
  @ApiPropertyOptional({ description: 'name' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'phone' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ description: 'avatar' })
  @IsOptional()
  @IsString()
  avatar?: string;

  @ApiPropertyOptional({ description: 'specialty' })
  @IsOptional()
  @IsString()
  specialty?: string;

  @ApiPropertyOptional({ description: 'introduction' })
  @IsOptional()
  @IsString()
  introduction?: string;

  @ApiPropertyOptional({ description: 'certifications json' })
  @IsOptional()
  @IsString()
  certifications?: string;

  @ApiPropertyOptional({ description: 'commission rate' })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  commissionRate?: number;

  @ApiPropertyOptional({ description: 'status' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  status?: number;
}

export class CoachScheduleSettingDto {
  @ApiProperty({ description: 'day of week 0-6' })
  @IsInt()
  @Min(0)
  @Max(6)
  @Type(() => Number)
  dayOfWeek: number;

  @ApiProperty({ description: 'start time HH:mm' })
  @IsString()
  startTime: string;

  @ApiProperty({ description: 'end time HH:mm' })
  @IsString()
  endTime: string;

  @ApiProperty({ description: 'is available' })
  @IsBoolean()
  isAvailable: boolean;
}

export class UpdateScheduleSettingsDto {
  @ApiProperty({ description: 'schedule settings', type: [CoachScheduleSettingDto] })
  @IsArray()
  settings: CoachScheduleSettingDto[];
}

export class CreateCoachCardSaleLinkDto {
  @ApiPropertyOptional({ description: '会员卡模板ID；不填表示通用售卡链接' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  templateId?: number;

  @ApiPropertyOptional({ description: '有效天数，默认30天，最大365天' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  @Type(() => Number)
  validDays?: number;
}

export class RecordCardSaleShareDto {
  @ApiPropertyOptional({ description: '分享渠道: WECHAT/POSTER/COPY/QRCODE' })
  @IsOptional()
  @IsString()
  channel?: string;
}

export class CreateCoachScheduleDto {
  @ApiProperty({ description: 'course id' })
  @IsInt()
  @Type(() => Number)
  courseId: number;

  @ApiProperty({ description: 'schedule start time' })
  @IsDateString()
  startTime: string;

  @ApiProperty({ description: 'schedule end time' })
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

export class BatchCreateCoachScheduleDto {
  @ApiProperty({ description: 'course id' })
  @IsInt()
  @Type(() => Number)
  courseId: number;

  @ApiProperty({ description: 'schedule date list' })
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

export class UpdateCoachScheduleDto {
  @ApiProperty({ description: 'schedule start time' })
  @IsDateString()
  startTime: string;

  @ApiProperty({ description: 'schedule end time' })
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

  @ApiPropertyOptional({ description: 'apply scope: single/future/series' })
  @IsOptional()
  @IsString()
  applyScope?: 'single' | 'future' | 'series';

  @ApiPropertyOptional({ description: 'reason' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class SuspendCoachScheduleDto {
  @ApiPropertyOptional({ description: 'apply scope: single/future/series' })
  @IsOptional()
  @IsString()
  applyScope?: 'single' | 'future' | 'series';

  @ApiPropertyOptional({ description: 'reason' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class SubstituteCoachScheduleDto {
  @ApiProperty({ description: 'substitute coach id' })
  @IsInt()
  @Type(() => Number)
  coachId: number;

  @ApiPropertyOptional({ description: 'apply scope: single/future/series' })
  @IsOptional()
  @IsString()
  applyScope?: 'single' | 'future' | 'series';

  @ApiPropertyOptional({ description: 'reason' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class CreateCoachScheduleChangeRequestDto {
  @ApiProperty({ description: 'action type' })
  @IsString()
  actionType: 'RESCHEDULE' | 'SUBSTITUTE';

  @ApiPropertyOptional({ description: 'schedule id' })
  @IsInt()
  @Type(() => Number)
  scheduleId: number;

  @ApiPropertyOptional({ description: 'schedule start time' })
  @IsOptional()
  @IsDateString()
  startTime?: string;

  @ApiPropertyOptional({ description: 'schedule end time' })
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

  @ApiPropertyOptional({ description: 'substitute coach id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  coachId?: number;

  @ApiPropertyOptional({ description: 'apply scope: single/future/series' })
  @IsOptional()
  @IsString()
  applyScope?: 'single' | 'future' | 'series';

  @ApiPropertyOptional({ description: 'reason' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class QueryCoachScheduleChangeRequestDto {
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

export class AuditCoachScheduleChangeRequestDto {
  @ApiProperty({ description: 'status APPROVED/REJECTED' })
  @IsString()
  status: 'APPROVED' | 'REJECTED';

  @ApiPropertyOptional({ description: 'audit remark' })
  @IsOptional()
  @IsString()
  auditRemark?: string;
}

export class QueryPerformanceDto {
  @ApiPropertyOptional({ description: 'start date' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'end date' })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}

export class CreateFollowUpDto {
  @ApiProperty({ description: 'student user id' })
  @IsInt()
  @Type(() => Number)
  studentUserId: number;

  @ApiProperty({ description: 'content' })
  @IsString()
  content: string;

  @ApiPropertyOptional({ description: 'next follow date' })
  @IsOptional()
  @IsDateString()
  nextFollowDate?: string;
}

export class QueryFollowUpDto {
  @ApiPropertyOptional({ description: 'student user id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  studentUserId?: number;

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

export class SubmitProfileDto {
  @ApiPropertyOptional({ description: 'avatar' })
  @IsOptional()
  @IsString()
  avatar?: string;

  @ApiPropertyOptional({ description: 'introduction' })
  @IsOptional()
  @IsString()
  introduction?: string;

  @ApiPropertyOptional({ description: 'certifications json' })
  @IsOptional()
  @IsString()
  certifications?: string;

  @ApiPropertyOptional({ description: 'specialty' })
  @IsOptional()
  @IsString()
  specialty?: string;
}

export class AuditProfileDto {
  @ApiProperty({ description: '1 approved 2 rejected' })
  @IsInt()
  @Type(() => Number)
  status: number;

  @ApiPropertyOptional({ description: 'reject reason' })
  @IsOptional()
  @IsString()
  rejectReason?: string;
}

export class QueryProfileReviewDto {
  @ApiPropertyOptional({ description: 'review status' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  status?: number;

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
