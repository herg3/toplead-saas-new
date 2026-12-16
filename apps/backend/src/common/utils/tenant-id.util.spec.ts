import { BadRequestException } from '@nestjs/common';
import { parseRequiredTenantId } from './tenant-id.util';

describe('parseRequiredTenantId', () => {
  it('parses positive integer tenant ids', () => {
    expect(parseRequiredTenantId('12')).toBe(12);
    expect(parseRequiredTenantId(8)).toBe(8);
  });

  it('rejects missing or invalid tenant ids', () => {
    for (const value of [undefined, null, '', 'abc', '1.5', '0', '-1', ['1']]) {
      expect(() => parseRequiredTenantId(value)).toThrow(BadRequestException);
    }
  });
});
