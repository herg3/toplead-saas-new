import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { StoreService } from './store.service';

describe('StoreService', () => {
  const prisma = {
    store: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
    },
  } as any;

  let service: StoreService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new StoreService(prisma);
  });

  it('list：按租户过滤并按门店 id 升序', async () => {
    prisma.store.findMany.mockResolvedValue([{ id: 1, tenantId: 5 }]);

    const rows = await service.list(5);

    expect(prisma.store.findMany).toHaveBeenCalledWith({
      where: { tenantId: 5 },
      orderBy: { id: 'asc' },
    });
    expect(rows).toHaveLength(1);
  });

  it('findOne：查不到（不在本租户或不存在）→ 404', async () => {
    prisma.store.findFirst.mockResolvedValue(null);

    await expect(service.findOne(5, 1)).rejects.toThrow(NotFoundException);
    expect(prisma.store.findFirst).toHaveBeenCalledWith({ where: { id: 1, tenantId: 5 } });
  });

  it('create：不传 code 时按已有门店数自动生成 S00N', async () => {
    prisma.store.count.mockResolvedValue(2);
    prisma.store.create.mockResolvedValue({ id: 3, tenantId: 5, code: 'S003' });

    await service.create(5, { name: '二店' });

    expect(prisma.store.create).toHaveBeenCalledWith({
      data: {
        tenantId: 5,
        name: '二店',
        code: 'S003',
        address: undefined,
        phone: undefined,
        businessHours: undefined,
        status: 1,
      },
    });
  });

  it('create：显式传 code 时使用传入值', async () => {
    prisma.store.create.mockResolvedValue({ id: 4, tenantId: 5, code: 'EAST' });

    await service.create(5, { name: '东门店', code: ' EAST ' });

    expect(prisma.store.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ code: 'EAST' }) }),
    );
    expect(prisma.store.count).not.toHaveBeenCalled();
  });

  it('create：门店编码重复（P2002）→ 400 明确报错', async () => {
    const err = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: '5.22.0',
    });
    prisma.store.create.mockRejectedValue(err);

    await expect(service.create(5, { name: '店', code: 'S001' })).rejects.toThrow(
      BadRequestException,
    );
  });
});
