/**
 * 文件路径: src/modules/auth/auth.controller.ts
 * 功能: 认证控制器
 */

import { Controller, Post, Get, Put, Body, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService, TokenResponse } from './auth.service';
import { LoginDto, RegisterDto, WechatLoginDto, RefreshTokenDto, WechatPhoneLoginDto, ChangePasswordDto } from './dto/auth.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

@ApiTags('认证')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @ApiOperation({ summary: '手机号密码登录' })
  @ApiResponse({ status: 200, description: '登录成功' })
  @ApiResponse({ status: 401, description: '用户名或密码错误' })
  async login(@Body() dto: LoginDto): Promise<TokenResponse> {
    return this.authService.login(dto);
  }

  @Post('register')
  @ApiOperation({ summary: '手机号注册' })
  @ApiResponse({ status: 201, description: '注册成功' })
  @ApiResponse({ status: 400, description: '手机号已注册' })
  async register(@Body() dto: RegisterDto): Promise<TokenResponse> {
    return this.authService.register(dto);
  }

  @Post('wechat-login')
  @ApiOperation({ summary: '微信登录' })
  @ApiResponse({ status: 200, description: '登录成功' })
  async wechatLogin(@Body() dto: WechatLoginDto): Promise<TokenResponse> {
    return this.authService.wechatLogin(dto);
  }

  @Post('wechat-phone')
  @ApiOperation({ summary: '微信手机号鉴权登录（白名单）' })
  @ApiResponse({ status: 200, description: '登录成功，返回 token + 角色信息' })
  @ApiResponse({ status: 403, description: '暂无权限，手机号未在后台配置' })
  async wechatPhoneLogin(@Body() dto: WechatPhoneLoginDto): Promise<TokenResponse> {
    return this.authService.wechatPhoneLogin(dto);
  }

  @Post('refresh')
  @ApiOperation({ summary: '刷新 Token' })
  @ApiResponse({ status: 200, description: '刷新成功' })
  @ApiResponse({ status: 401, description: 'Token 已过期' })
  async refreshToken(@Body() dto: RefreshTokenDto): Promise<TokenResponse> {
    return this.authService.refreshToken(dto);
  }

  @Get('profile')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '获取当前用户信息' })
  @ApiResponse({ status: 200, description: '获取成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  async getProfile(@Request() req: any) {
    return this.authService.getProfile(req.user.id);
  }

  @Put('profile')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '更新用户资料' })
  @ApiResponse({ status: 200, description: '更新成功' })
  async updateProfile(
    @Request() req: any,
    @Body() dto: { nickname?: string; gender?: number; birthday?: string; avatar?: string }
  ) {
    return this.authService.updateProfile(req.user.id, dto);
  }
  @Put('password')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '修改当前登录账号密码' })
  async changePassword(@Request() req: any, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(req.user.id, dto);
  }
}

