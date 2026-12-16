import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Matches, Max, Min } from 'class-validator';
import { ALLOWED_UPLOAD_TYPES } from '../upload.constants';

const PUBLIC_UPLOAD_TYPES = ['logo', 'banner', 'images'] as const;

export class CreateSignedUploadUrlDto {
  @ApiProperty({ description: '已保存的上传路径，例如 /uploads/images/example.jpg' })
  @IsString()
  @Matches(new RegExp(`^/?uploads/(${ALLOWED_UPLOAD_TYPES.join('|')})/[^/\\\\]+$`, 'i'), {
    message: 'path must be an upload path like /uploads/images/file.jpg',
  })
  path: string;

  @ApiPropertyOptional({ description: '签名有效期，单位秒，默认 300 秒' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(60)
  @Max(3600)
  expiresInSeconds?: number;
}

export class CreatePublicSignedUploadUrlDto {
  @ApiProperty({ description: '公开展示用上传路径，例如 /uploads/images/example.jpg' })
  @IsString()
  @Matches(new RegExp(`^/?uploads/(${PUBLIC_UPLOAD_TYPES.join('|')})/[^/\\\\]+$`, 'i'), {
    message: 'path must be a public upload path like /uploads/images/file.jpg',
  })
  path: string;

  @ApiPropertyOptional({ description: '签名有效期，单位秒，默认 300 秒' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(60)
  @Max(3600)
  expiresInSeconds?: number;
}
