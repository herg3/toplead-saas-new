import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { PrismaService } from '../../prisma/prisma.service';
import { parseRequiredTenantId } from '../utils/tenant-id.util';

function parseTenantId(rawTenantId: unknown): number | undefined {
  if (rawTenantId === undefined || rawTenantId === null || rawTenantId === '') {
    return undefined;
  }

  return parseRequiredTenantId(rawTenantId);
}

@Injectable()
export class TenantInterceptor implements NestInterceptor {
  constructor(private readonly prisma: PrismaService) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<any>> {
    const request = context.switchToHttp().getRequest();
    const headerTenantId = parseTenantId(request.headers['x-tenant-id']);
    const user = request.user;

    if (!user) {
      request.tenantId = headerTenantId;
      return next.handle();
    }

    if (user.role === 'PLATFORM') {
      request.tenantId = headerTenantId;
      return next.handle();
    }

    const tenantId = headerTenantId ?? user.tenantId;
    if (!tenantId) {
      throw new UnauthorizedException('用户未绑定租户');
    }

    const tenantUser = await this.prisma.tenantUser.findUnique({
      where: { tenantId_userId: { tenantId, userId: user.id } },
    });

    if (!tenantUser) {
      throw new ForbiddenException('无权访问该租户');
    }

    request.tenantId = tenantId;
    return next.handle();
  }
}
