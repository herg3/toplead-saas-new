import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';

export interface JwtPayload {
  sub: number;
  phone?: string;
  role: string;
  tenantId?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly prisma: PrismaService,
    configService: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });

    if (!user) {
      throw new UnauthorizedException('用户不存在');
    }

    if (user.status !== 1) {
      throw new UnauthorizedException('账号已被禁用');
    }

    let tenantId: number | undefined;
    let storeId: number | undefined;

    if (user.role !== 'PLATFORM') {
      // 手术 A：tenantId 只来自 JWT payload，并校验该用户确实绑定了这个租户
      if (!payload.tenantId) {
        throw new UnauthorizedException('登录态缺少租户，请重新登录');
      }

      const membership = await this.prisma.tenantUser.findUnique({
        where: { tenantId_userId: { tenantId: payload.tenantId, userId: user.id } },
      });

      if (!membership) {
        throw new UnauthorizedException('用户未绑定租户');
      }

      tenantId = payload.tenantId;
      storeId = membership.storeId ?? undefined;
    }

    return {
      id: user.id,
      phone: user.phone,
      nickname: user.nickname,
      avatar: user.avatar,
      role: user.role,
      tenantId,
      storeId,
    };
  }
}
