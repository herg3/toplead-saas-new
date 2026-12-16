/**
 * 文件路径: src/modules/auth/dto/auth.dto.ts
 * 功能: 认证相关 DTO
 */

import { IsString, IsNotEmpty, IsOptional, MinLength, Matches, IsNumber } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class LoginDto {
  @ApiProperty({ description: '手机号或账号', example: '13800000000' })
  @IsString()
  @IsNotEmpty({ message: '手机号不能为空' })
  @Matches(/^(1[3-9]\d{9}|[A-Za-z0-9_.-]{2,32})$/, { message: '手机号或账号格式不正确' })
  phone: string;

  @ApiProperty({ description: '密码', example: '123456' })
  @IsString()
  @IsNotEmpty({ message: '密码不能为空' })
  password: string;
}

export class RegisterDto {
  @ApiProperty({ description: '手机号', example: '13800000000' })
  @IsString()
  @IsNotEmpty({ message: '手机号不能为空' })
  @Matches(/^1[3-9]\d{9}$/, { message: '手机号格式不正确' })
  phone: string;

  @ApiPropertyOptional({ description: '密码', example: '123456' })
  @IsString()
  @IsOptional()
  @MinLength(6, { message: '密码至少6位' })
  password?: string;

  @ApiPropertyOptional({ description: '昵称', example: '健身达人' })
  @IsString()
  @IsOptional()
  nickname?: string;

  @ApiPropertyOptional({ description: '验证码', example: '123456' })
  @IsString()
  @IsOptional()
  code?: string;
}

export class WechatLoginDto {
  @ApiProperty({ description: '微信登录 code' })
  @IsString()
  @IsNotEmpty({ message: 'code 不能为空' })
  code: string;

  @ApiPropertyOptional({ description: '加密数据' })
  @IsString()
  @IsOptional()
  encryptedData?: string;

  @ApiPropertyOptional({ description: '加密向量' })
  @IsString()
  @IsOptional()
  iv?: string;
}

/**
 * 微信手机号鉴权登录 DTO
 * 生产模式：phoneCode 传微信手机号授权 code，后端调用微信 API 获取手机号
 */
export class WechatPhoneLoginDto {
  @ApiProperty({ description: '微信登录code（用于获取openid）' })
  @IsString()
  @IsNotEmpty({ message: 'loginCode不能为空' })
  loginCode: string;

  @ApiProperty({ description: '微信手机号授权 code' })
  @IsString()
  @IsNotEmpty({ message: 'phoneCode不能为空' })
  phoneCode: string;

  @ApiProperty({ description: '租户ID', example: 1 })
  @IsNumber()
  @Type(() => Number)
  tenantId: number;
}

export class RefreshTokenDto {
  @ApiProperty({ description: '刷新 Token' })
  @IsString()
  @IsNotEmpty({ message: 'refreshToken 不能为空' })
  refreshToken: string;
}

export class SendCodeDto {
  @ApiProperty({ description: '手机号', example: '13800000000' })
  @IsString()
  @IsNotEmpty({ message: '手机号不能为空' })
  @Matches(/^1[3-9]\d{9}$/, { message: '手机号格式不正确' })
  phone: string;
}

export class ChangePasswordDto {
  @ApiProperty({ description: '当前密码', example: 'old-password' })
  @IsString()
  @IsNotEmpty({ message: '当前密码不能为空' })
  currentPassword: string;

  @ApiProperty({ description: '新密码', example: 'new-password' })
  @IsString()
  @IsNotEmpty({ message: '新密码不能为空' })
  @MinLength(6, { message: '新密码至少6位' })
  newPassword: string;
}
