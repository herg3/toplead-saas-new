/**
 * 文件路径: src/modules/platform/auth.controller.ts
 * 功能: P端平台认证控制器
 */

import { Controller, Post, Get, Body, UseGuards, Request, UnauthorizedException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiProperty } from '@nestjs/swagger';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { PlatformAuthGuard } from '../../common/guards/platform-auth.guard';
import { UserRole } from '@prisma/client';
import { IsString, IsNotEmpty } from 'class-validator';
import * as bcrypt from 'bcryptjs';

class PlatformLoginDto {
  @ApiProperty({ description: '用户名/手机号', example: 'admin' })
  @IsString()
  @IsNotEmpty({ message: '用户名不能为空' })
  username: string;

  @ApiProperty({ description: '密码', example: '888888' })
  @IsString()
  @IsNotEmpty({ message: '密码不能为空' })
  password: string;
}

@ApiTags('P端-认证')
@Controller('platform/auth')
export class PlatformAuthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  @Post('login')
  @ApiOperation({ summary: '平台管理员登录' })
  async login(@Body() dto: PlatformLoginDto) {
    // 查找平台管理员用户
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [
          { phone: dto.username },
          { nickname: dto.username },
        ],
        role: UserRole.PLATFORM,
      },
    });

    if (!user) {
      throw new UnauthorizedException('用户名或密码错误');
    }

    // 验证密码
    const isValid = await bcrypt.compare(dto.password, user.password || '');
    if (!isValid) {
      throw new UnauthorizedException('用户名或密码错误');
    }

    // 生成 token - 包含完整信息
    const payload = { 
      sub: user.id, 
      phone: user.phone,
      role: user.role,
    };

    const token = this.jwtService.sign(payload);
    const refreshToken = this.jwtService.sign(payload, { expiresIn: '7d' });

    return {
      token,
      refreshToken,
      user: {
        id: user.id,
        username: user.nickname || user.phone,
        email: user.phone,
        role: user.role,
        status: user.status,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    };
  }

  @Post('logout')
  @UseGuards(PlatformAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '退出登录' })
  async logout() {
    // 可以在这里清理 token 缓存等
    return { success: true };
  }

  @Get('profile')
  @UseGuards(PlatformAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '获取当前用户信息' })
  async getProfile(@Request() req: any) {
    const user = await this.prisma.user.findUnique({
      where: { id: req.user.id },
    });

    if (!user || user.role !== UserRole.PLATFORM) {
      throw new UnauthorizedException('无权限访问');
    }

    return {
      id: user.id,
      username: user.nickname || user.phone,
      email: user.phone,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
