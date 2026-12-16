import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class CreateStoreDto {
  @ApiProperty({ description: '租户 ID（平台建店时必填）' })
  @IsInt()
  @Min(1)
  @Type(() => Number)
  tenantId: number;

  @ApiProperty({ description: '门店名称' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ description: '门店编码（不传自动生成 S001、S002…）' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  code?: string;

  @ApiPropertyOptional({ description: '地址' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  address?: string;

  @ApiPropertyOptional({ description: '电话' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional({ description: '营业时间文本' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  businessHours?: string;
}
