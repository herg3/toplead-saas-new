import { ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class UploadAccessGuard extends AuthGuard('jwt') {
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

    if (!['OWNER', 'PLATFORM'].includes(user.role)) {
      throw new ForbiddenException('无权限访问上传文件');
    }

    return user;
  }
}
