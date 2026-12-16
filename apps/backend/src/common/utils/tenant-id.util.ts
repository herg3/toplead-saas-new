import { BadRequestException } from '@nestjs/common';

export function parseRequiredTenantId(value: unknown): number {
  if (Array.isArray(value) || value === undefined || value === null || value === '') {
    throw new BadRequestException('租户ID格式错误');
  }

  const tenantId = Number(value);

  if (!Number.isInteger(tenantId) || tenantId <= 0) {
    throw new BadRequestException('租户ID格式错误');
  }

  return tenantId;
}
