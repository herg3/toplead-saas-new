import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, Matches, Max, Min } from 'class-validator';

export class QueryTrainingRecordDto {
  @ApiPropertyOptional({ description: 'Page number' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number;

  @ApiPropertyOptional({ description: 'Page size' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  pageSize?: number;

  @ApiPropertyOptional({ description: 'Keyword for course name or member info' })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: 'Filter by member user id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  userId?: number;

  @ApiPropertyOptional({ description: 'Filter by coach id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  coachId?: number;

  @ApiPropertyOptional({ description: 'Start trained date' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'End trained date' })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}

export class UpdateMemberNoteDto {
  @ApiPropertyOptional({ description: 'Member training note' })
  @IsOptional()
  @IsString()
  memberNote?: string;
}

export class UpdateCoachNoteDto {
  @ApiPropertyOptional({ description: 'Coach training note' })
  @IsOptional()
  @IsString()
  coachNote?: string;
}

export class AddTrainingRecordImageDto {
  @ApiPropertyOptional({ description: 'Raw uploaded image path' })
  @IsString()
  @Matches(/^(https?:\/\/|\/uploads\/).+/i, { message: 'imageUrl must be a valid URL or upload path' })
  imageUrl!: string;

  @ApiPropertyOptional({ description: 'Sort order' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  sortOrder?: number;
}

export class CreateManualTrainingRecordDto {
  @ApiPropertyOptional({ description: 'Course or training title' })
  @IsString()
  courseName!: string;

  @ApiPropertyOptional({ description: 'Training datetime' })
  @IsDateString()
  trainedAt!: string;

  @ApiPropertyOptional({ description: 'Training location' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ description: 'Member training note' })
  @IsOptional()
  @IsString()
  memberNote?: string;
}

export class UpdateOwnerTrainingRecordDto {
  @ApiPropertyOptional({ description: 'Member training note' })
  @IsOptional()
  @IsString()
  memberNote?: string;

  @ApiPropertyOptional({ description: 'Coach note' })
  @IsOptional()
  @IsString()
  coachNote?: string;

  @ApiPropertyOptional({ description: 'Record status' })
  @IsOptional()
  @IsIn(['ACTIVE', 'ARCHIVED'])
  status?: 'ACTIVE' | 'ARCHIVED';
}
