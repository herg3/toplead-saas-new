/**
 * 文件路径: src/common/decorators/roles.decorator.ts
 * 功能: 角色权限装饰器
 */

import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

/**
 * @Roles() 装饰器
 * 标记接口需要的角色权限
 * 
 * @example
 * ```typescript
 * @Roles('OWNER', 'PLATFORM')
 * @Get()
 * async getData() {
 *   // 只有 OWNER 或 PLATFORM 角色可以访问
 * }
 * ```
 */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);


