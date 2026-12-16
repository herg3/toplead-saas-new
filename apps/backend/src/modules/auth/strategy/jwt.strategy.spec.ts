import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy（手术 A：tenantId 只认 JWT payload）', () => {
  const prisma = {
    user: { findUnique: jest.fn() },
    tenantUser: { findUnique: jest.fn(), findFirst: jest.fn() },
  } as any;

  const configService = {
    getOrThrow: jest.fn(() => 'test-secret'),
  } as any;

  const strategy = new JwtStrategy(prisma, configService);

  const activeUser = {
    id: 7,
    phone: '13800000000',
    nickname: '会员',
    avatar: null,
    role: 'OWNER',
    status: 1,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('payload 带 tenantId 且成员关系存在 → 返回该 tenantId', async () => {
    prisma.user.findUnique.mockResolvedValue(activeUser);
    prisma.tenantUser.findUnique.mockResolvedValue({ tenantId: 3, userId: 7 });

    const result = await strategy.validate({ sub: 7, role: 'OWNER', tenantId: 3 });

    expect(prisma.tenantUser.findUnique).toHaveBeenCalledWith({
      where: { tenantId_userId: { tenantId: 3, userId: 7 } },
    });
    expect(prisma.tenantUser.findFirst).not.toHaveBeenCalled();
    expect(result.tenantId).toBe(3);
  });

  it('payload 没有 tenantId → 401（不再从数据库猜一个租户）', async () => {
    prisma.user.findUnique.mockResolvedValue(activeUser);

    await expect(strategy.validate({ sub: 7, role: 'OWNER' })).rejects.toThrow(
      UnauthorizedException,
    );
    expect(prisma.tenantUser.findFirst).not.toHaveBeenCalled();
  });

  it('payload 的 tenantId 与该用户无成员关系 → 401', async () => {
    prisma.user.findUnique.mockResolvedValue(activeUser);
    prisma.tenantUser.findUnique.mockResolvedValue(null);

    await expect(strategy.validate({ sub: 7, role: 'OWNER', tenantId: 9 })).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('平台账号 → 不查 tenantUser，tenantId 为 undefined', async () => {
    prisma.user.findUnique.mockResolvedValue({ ...activeUser, role: 'PLATFORM' });

    const result = await strategy.validate({ sub: 7, role: 'PLATFORM' });

    expect(prisma.tenantUser.findUnique).not.toHaveBeenCalled();
    expect(result.tenantId).toBeUndefined();
    expect(result.role).toBe('PLATFORM');
  });
});
