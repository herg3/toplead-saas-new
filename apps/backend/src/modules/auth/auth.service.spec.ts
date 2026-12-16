import { AuthService } from './auth.service';
import { ForbiddenException } from '@nestjs/common';

describe('AuthService', () => {
  it('should be defined', () => {
    expect(AuthService).toBeDefined();
  });

  describe('wechatPhoneLogin', () => {
    const prisma = {
      user: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      tenantUser: {
        findUnique: jest.fn(),
      },
    } as any;

    const jwtService = {
      sign: jest.fn(() => 'token'),
    } as any;

    const configService = {
      get: jest.fn((key: string, fallback?: string) => fallback),
      getOrThrow: jest.fn(() => 'refresh-secret'),
    } as any;

    const wechatClient = {
      getPhoneNumber: jest.fn(),
      code2Session: jest.fn(),
    } as any;

    const uploadService = {
      createResponseSignedUrl: jest.fn((value?: string | null) => value || ''),
    } as any;

    let service: AuthService;

    beforeEach(() => {
      jest.clearAllMocks();
      service = new AuthService(prisma, jwtService, configService, wechatClient, uploadService);
      wechatClient.getPhoneNumber.mockResolvedValue('13800000000');
      wechatClient.code2Session.mockResolvedValue({ openid: 'openid-1', unionid: 'unionid-1' });
    });

    it('does not create users for unauthorized WeChat phone login', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.wechatPhoneLogin({
          loginCode: 'login-code',
          phoneCode: 'phone-code',
          tenantId: 1,
        }),
      ).rejects.toThrow(ForbiddenException);

      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('binds WeChat identity for existing authorized users', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 7,
        phone: '13800000000',
        nickname: '用户0000',
        avatar: null,
        role: 'USER',
        status: 1,
        openid: null,
        unionid: null,
      });
      prisma.tenantUser.findUnique.mockResolvedValue({ tenantId: 1, userId: 7 });
      prisma.user.update.mockResolvedValue(undefined);

      const result = await service.wechatPhoneLogin({
        loginCode: 'login-code',
        phoneCode: 'phone-code',
        tenantId: 1,
      });

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 7 },
        data: {
          openid: 'openid-1',
          unionid: 'unionid-1',
          lastLoginAt: expect.any(Date),
        },
      });
      expect(result.accessToken).toBe('token');
    });
  });
});
