import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class QueryTrainingPlanDto {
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

  @ApiPropertyOptional({ description: 'Keyword for title, goal or course name' })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: 'Filter by course id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  courseId?: number;

  @ApiPropertyOptional({ description: 'Plan status' })
  @IsOptional()
  @IsIn(['ACTIVE', 'ARCHIVED'])
  status?: 'ACTIVE' | 'ARCHIVED';
}

export class UpsertTrainingPlanDto {
  @ApiPropertyOptional({ description: 'Course id' })
  @IsInt()
  @Type(() => Number)
  courseId!: number;

  @ApiPropertyOptional({ description: 'Plan title' })
  @IsString()
  title!: string;

  @ApiPropertyOptional({ description: 'Training goal' })
  @IsOptional()
  @IsString()
  goal?: string;

  @ApiPropertyOptional({ description: 'Training plan content' })
  @IsString()
  content!: string;

  @ApiPropertyOptional({ description: 'Coach note' })
  @IsOptional()
  @IsString()
  coachNote?: string;
}

export class UpdateTrainingPlanDto {
  @ApiPropertyOptional({ description: 'Course id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  courseId?: number;

  @ApiPropertyOptional({ description: 'Plan title' })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({ description: 'Training goal' })
  @IsOptional()
  @IsString()
  goal?: string;

  @ApiPropertyOptional({ description: 'Training plan content' })
  @IsOptional()
  @IsString()
  content?: string;

  @ApiPropertyOptional({ description: 'Coach note' })
  @IsOptional()
  @IsString()
  coachNote?: string;

  @ApiPropertyOptional({ description: 'Plan status' })
  @IsOptional()
  @IsIn(['ACTIVE', 'ARCHIVED'])
  status?: 'ACTIVE' | 'ARCHIVED';
}

export class QueryTrainingPlanTemplateDto {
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

  @ApiPropertyOptional({ description: 'Keyword for title, goal or course name' })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: 'Filter by course id. Returns generic templates and templates bound to this course.' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  courseId?: number;

  @ApiPropertyOptional({ description: 'Template status' })
  @IsOptional()
  @IsIn(['ACTIVE', 'ARCHIVED'])
  status?: 'ACTIVE' | 'ARCHIVED';
}

export class UpsertTrainingPlanTemplateDto {
  @ApiPropertyOptional({ description: 'Optional course id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  courseId?: number;

  @ApiPropertyOptional({ description: 'Template title' })
  @IsString()
  title!: string;

  @ApiPropertyOptional({ description: 'Training goal' })
  @IsOptional()
  @IsString()
  goal?: string;

  @ApiPropertyOptional({ description: 'Training plan content' })
  @IsString()
  content!: string;

  @ApiPropertyOptional({ description: 'Coach note' })
  @IsOptional()
  @IsString()
  coachNote?: string;
}
