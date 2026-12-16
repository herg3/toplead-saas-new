import { BadRequestException } from '@nestjs/common';
import { PlatformAgreementService } from './agreement.service';

describe('PlatformAgreementService', () => {
  const prisma = {
    platformAgreement: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
  } as any;

  const auditLogService = {
    create: jest.fn(),
  } as any;

  const publicCacheService = {
    getAgreement: jest.fn((_type: string, loader: () => Promise<any>) => loader()),
  } as any;

  const themeAuditService = {
    submitAgreementAudit: jest.fn(),
  } as any;

  let service: PlatformAgreementService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new PlatformAgreementService(prisma, publicCacheService, auditLogService, themeAuditService);
    prisma.platformAgreement.findUnique.mockResolvedValue({
      id: 3,
      type: 'USER',
      title: '旧用户协议',
      content: '旧内容',
      version: 'v1.0',
      status: 1,
      updatedBy: 7,
      createdAt: new Date('2026-05-01T00:00:00Z'),
      updatedAt: new Date('2026-05-01T00:00:00Z'),
    });
    themeAuditService.submitAgreementAudit.mockResolvedValue({
      id: 19,
      status: 'PENDING',
      autoAuditStatus: 'REVIEW',
    });
  });

  it('submits agreement changes to content audit instead of writing directly', async () => {
    const result = await service.update('USER', {
      title: ' 新用户协议 ',
      content: ' 新内容 ',
      version: ' v1.1 ',
      status: 1,
    }, 9);

    expect(themeAuditService.submitAgreementAudit).toHaveBeenCalledWith(
      9,
      expect.objectContaining({ title: '旧用户协议', content: '旧内容' }),
      expect.objectContaining({
        type: 'USER',
        title: '新用户协议',
        content: '新内容',
        version: 'v1.1',
        status: 1,
        updatedBy: 9,
      }),
    );
    expect(auditLogService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'PLATFORM_AGREEMENT_AUDIT_SUBMIT',
        module: 'agreement',
        targetId: 19,
      }),
    );
    expect(result).toEqual(expect.objectContaining({
      auditId: 19,
      auditStatus: 'PENDING',
      applied: false,
    }));
  });

  it('rejects empty agreement content before submitting audit', async () => {
    await expect(service.update('USER', {
      title: '用户协议',
      content: ' ',
      status: 1,
    }, 9)).rejects.toThrow(new BadRequestException('协议正文不能为空'));

    expect(themeAuditService.submitAgreementAudit).not.toHaveBeenCalled();
  });

  it('uses shared public cache for published agreements', async () => {
    prisma.platformAgreement.findFirst.mockResolvedValue({
      id: 8,
      type: 'USER',
      title: '鐢ㄦ埛鍗忚',
      content: 'public',
      version: 'v1.2',
      status: 1,
    });

    const result = await service.findPublic('USER');

    expect(publicCacheService.getAgreement).toHaveBeenCalledWith('USER', expect.any(Function));
    expect(result).toEqual(expect.objectContaining({ type: 'USER', title: '鐢ㄦ埛鍗忚' }));
  });
});
