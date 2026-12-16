import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

const COLOR_PATTERN = /^(#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})|rgba?\(\d+,\s*\d+,\s*\d+(?:,\s*[\d.]+)?\))$/;

export class UpdateThemeDto {
  @ApiPropertyOptional({ description: '主色' })
  @IsOptional()
  @IsString()
  @Matches(COLOR_PATTERN, { message: 'primaryColor 格式不正确' })
  primaryColor?: string;

  @ApiPropertyOptional({ description: '辅助色' })
  @IsOptional()
  @IsString()
  @Matches(COLOR_PATTERN, { message: 'secondaryColor 格式不正确' })
  secondaryColor?: string;

  @ApiPropertyOptional({ description: '背景色' })
  @IsOptional()
  @IsString()
  @Matches(COLOR_PATTERN, { message: 'backgroundColor 格式不正确' })
  backgroundColor?: string;

  @ApiPropertyOptional({ description: '是否深色主题' })
  @IsOptional()
  @IsBoolean()
  isDark?: boolean;

  @ApiPropertyOptional({ description: 'Logo 地址' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  logoUrl?: string;

  @ApiPropertyOptional({ description: 'Banner 地址' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bannerUrl?: string;

  @ApiPropertyOptional({ description: '列表展示图' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  listImage?: string;

  @ApiPropertyOptional({ description: '门店展示名' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  storeName?: string;

  @ApiPropertyOptional({ description: '教练称呼' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  coachLabel?: string;
}
