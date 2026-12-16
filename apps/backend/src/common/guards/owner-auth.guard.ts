import { Injectable, ExecutionContext, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class OwnerAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    return super.canActivate(context);
  }

  handleRequest(err: unknown, user: any, info: unknown, context: ExecutionContext) {
    if (err) {
      throw err;
    }

    if (!user) {
      throw new UnauthorizedException('请先登录');
    }

    if (user.role !== 'OWNER') {
      throw new ForbiddenException('无权限访问');
    }

    return user;
  }
}
