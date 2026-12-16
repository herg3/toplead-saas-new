import { Injectable, UnauthorizedException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../prisma/prisma.service';
import { LoginDto, RegisterDto, WechatLoginDto, RefreshTokenDto, WechatPhoneLoginDto, ChangePasswordDto } from './dto/auth.dto';
import { WechatClient } from './wechat.client';
import { UploadService } from '../upload/upload.service';

export interface JwtPayload {
  sub: number;
  phone: string;
  role: string;
  tenantId?: number;
}

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: {
    id: number;
    phone: string;
    nickname: string | null;
    avatar: string | null;
    avatarRaw?: string | null;
    role: string;
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly wechatClient: WechatClient,
    private readonly uploadService: UploadService,
  ) {}

  private isDevelopmentLoginEnabled(): boolean {
    return this.configService.get('NODE_ENV') !== 'production'
      && this.configService.get('DEV_AUTH_ENABLED') === 'true';
  }

  private withSignedAvatar<T extends { avatar: string | null }>(user: T): T & { avatarRaw: string | null } {
    return {
      ...user,
      avatarRaw: user.avatar,
      avatar: this.uploadService.createResponseSignedUrl(user.avatar),
    };
  }

  async login(dto: LoginDto): Promise<TokenResponse> {
    const user = await this.prisma.user.findFirst({
      where: { OR: [{ phone: dto.phone }, { nickname: dto.phone }] },
    });

    if (!user) {
      throw new UnauthorizedException('用户不存在');
    }

    if (user.status !== 1) {
      throw new UnauthorizedException('账号已被禁用');
    }

    if (user.password) {
      const isPasswordValid = await bcrypt.compare(dto.password, user.password);
      if (!isPasswordValid) {
        throw new UnauthorizedException('密码错误');
      }
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return await this.generateTokens(user);
  }

  async register(dto: RegisterDto): Promise<TokenResponse> {
    const existingUser = await this.prisma.user.findUnique({
      where: { phone: dto.phone },
    });

    if (existingUser) {
      throw new BadRequestException('手机号已注册');
    }

    const hashedPassword = dto.password ? await bcrypt.hash(dto.password, 10) : null;

    const user = await this.prisma.user.create({
      data: {
        phone: dto.phone,
        password: hashedPassword,
        nickname: dto.nickname || `用户${dto.phone.slice(-4)}`,
        role: 'USER',
        status: 1,
        lastLoginAt: new Date(),
      },
    });

    return await this.generateTokens(user);
  }

  async wechatLogin(dto: WechatLoginDto): Promise<TokenResponse> {
    const session = await this.wechatClient.code2Session(dto.code);

    let user = await this.prisma.user.findUnique({
      where: { openid: session.openid },
    });

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          phone: `wx_${Date.now()}`,
          openid: session.openid,
          unionid: session.unionid,
          nickname: '微信用户',
          role: 'USER',
          status: 1,
          lastLoginAt: new Date(),
        },
      });
    } else {
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          unionid: session.unionid || user.unionid,
          lastLoginAt: new Date(),
        },
      });
    }

    return await this.generateTokens(user);
  }

  async refreshToken(dto: RefreshTokenDto): Promise<TokenResponse> {
    try {
      const payload = this.jwtService.verify(dto.refreshToken, {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });

      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
      });

      if (!user || user.status !== 1) {
        throw new UnauthorizedException('用户不存在或已被禁用');
      }

      return await this.generateTokens(user);
    } catch (error) {
      throw new UnauthorizedException('Token 已过期，请重新登录');
    }
  }

  async wechatPhoneLogin(dto: WechatPhoneLoginDto): Promise<TokenResponse> {
    const isDevPhoneLogin = dto.phoneCode.startsWith('dev_');
    if (isDevPhoneLogin && !this.isDevelopmentLoginEnabled()) {
      throw new ForbiddenException('开发登录不可用');
    }

    const phone = isDevPhoneLogin
      ? dto.phoneCode.replace('dev_', '')
      : await this.wechatClient.getPhoneNumber(dto.phoneCode);
    const session = isDevPhoneLogin ? undefined : await this.wechatClient.code2Session(dto.loginCode);

    let user = await this.prisma.user.findUnique({
      where: { phone },
    });

    if (!user && isDevPhoneLogin) {
      user = await this.prisma.user.create({
        data: {
          phone,
          nickname: `用户${phone.slice(-4)}`,
          role: 'USER',
          status: 1,
          lastLoginAt: new Date(),
        },
      });
    }

    if (!user) {
      throw new ForbiddenException('暂无权限，请联系管理员开通');
    }

    if (user.status !== 1) {
      throw new ForbiddenException('账号已被禁用，请联系管理员');
    }

    if (user.role !== 'PLATFORM') {
      let tenantUser = await this.prisma.tenantUser.findUnique({
        where: { tenantId_userId: { tenantId: dto.tenantId, userId: user.id } },
      });

      if (!tenantUser && isDevPhoneLogin) {
        tenantUser = await this.prisma.tenantUser.create({
          data: {
            tenantId: dto.tenantId,
            userId: user.id,
            role: user.role,
          },
        });
      }

      if (!tenantUser) {
        throw new ForbiddenException('暂无权限，请联系管理员开通');
      }
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        openid: session?.openid || user.openid,
        unionid: session?.unionid || user.unionid,
        lastLoginAt: new Date(),
      },
    });

    return this.generateTokens(user, user.role === 'PLATFORM' ? undefined : dto.tenantId);
  }

  async getProfile(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        phone: true,
        nickname: true,
        avatar: true,
        gender: true,
        birthday: true,
        role: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('用户不存在');
    }

    return this.withSignedAvatar(user);
  }

  async updateProfile(
    userId: number,
    dto: { nickname?: string; gender?: number; birthday?: string; avatar?: string },
  ) {
    const updateData: any = {};
    if (dto.nickname !== undefined) updateData.nickname = dto.nickname;
    if (dto.gender !== undefined) updateData.gender = dto.gender;
    if (dto.avatar !== undefined) updateData.avatar = dto.avatar;
    if (dto.birthday !== undefined) {
      updateData.birthday = dto.birthday ? new Date(dto.birthday) : null;
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        phone: true,
        nickname: true,
        avatar: true,
        gender: true,
        birthday: true,
        role: true,
      },
    });

    return this.withSignedAvatar(user);
  }
  async changePassword(userId: number, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.status !== 1) {
      throw new UnauthorizedException('用户不存在或已被禁用');
    }
    if (!user.password) {
      throw new BadRequestException('当前账号未设置密码');
    }

    const currentPasswordValid = await bcrypt.compare(dto.currentPassword, user.password);
    if (!currentPasswordValid) {
      throw new BadRequestException('当前密码错误');
    }

    const samePassword = await bcrypt.compare(dto.newPassword, user.password);
    if (samePassword) {
      throw new BadRequestException('新密码不能与当前密码相同');
    }

    const password = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { password },
    });

    return { success: true };
  }

  private async resolveTenantIdForUser(user: any): Promise<number | undefined> {
    if (user.role === 'PLATFORM') {
      return undefined;
    }

    const tenantUser = await this.prisma.tenantUser.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
    });

    return tenantUser?.tenantId;
  }

  private async generateTokens(user: any, tenantIdOverride?: number): Promise<TokenResponse> {
    const tenantId =
      user.role === 'PLATFORM'
        ? undefined
        : tenantIdOverride ?? (await this.resolveTenantIdForUser(user));

    const payload: JwtPayload = {
      sub: user.id,
      phone: user.phone,
      role: user.role,
      tenantId,
    };

    const accessToken = this.jwtService.sign(payload);
    const refreshToken = this.jwtService.sign(payload, {
      secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
      expiresIn: this.configService.get('JWT_REFRESH_EXPIRES_IN', '30d'),
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: 7 * 24 * 60 * 60,
      user: {
        id: user.id,
        phone: user.phone,
        nickname: user.nickname,
        avatar: this.uploadService.createResponseSignedUrl(user.avatar),
        avatarRaw: user.avatar,
        role: user.role,
      },
    };
  }

  async validateUser(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });

    if (!user || user.status !== 1) {
      throw new UnauthorizedException('用户不存在或已被禁用');
    }

    return user;
  }
}

