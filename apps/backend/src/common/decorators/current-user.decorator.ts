/**
 * 文件路径: src/common/decorators/current-user.decorator.ts
 * 功能: 当前用户装饰器
 */

import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/**
 * @CurrentUser() 装饰器
 * 从请求中获取当前登录用户信息
 * 
 * @example
 * ```typescript
 * @Get('profile')
 * async getProfile(@CurrentUser() user: any) {
 *   // user 为当前登录用户对象
 *   return user;
 * }
 * 
 * @Get('id')
 * async getId(@CurrentUser('id') userId: number) {
 *   // 只获取用户ID
 *   return userId;
 * }
 * ```
 */
export const CurrentUser = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user;

    if (data) {
      return user?.[data];
    }

    return user;
  },
);
