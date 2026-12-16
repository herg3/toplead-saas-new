import { Injectable, ExecutionContext, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class CoachAuthGuard extends AuthGuard('jwt') {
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

    if (user.role !== 'COACH') {
      throw new ForbiddenException('仅教练可访问');
    }

    return user;
  }
}
