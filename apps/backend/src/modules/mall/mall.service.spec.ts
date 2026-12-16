import { BadRequestException } from '@nestjs/common';
import { MallService } from './mall.service';

describe('MallService', () => {
  const product = {
    id: 20,
    tenantId: 1,
    categoryId: null,
    name: '能量胶',
    cover: '/uploads/mall/gel.png',
    type: 'PHYSICAL',
    status: 1,
    category: null,
    skus: [],
  };

  const sku = {
    id: 30,
    tenantId: 1,
    productId: product.id,
    name: '默认规格',
    price: 19.9,
    stock: 1,
    status: 1,
    product,
  };

  const address = {
    id: 40,
    tenantId: 1,
    userId: 7,
    receiverName: '张三',
    phone: '13800138000',
    province: '上海',
    city: '上海市',
    district: '浦东新区',
    detail: '训练中心 1 号',
    postalCode: '',
    isDefault: true,
  };

  const createdOrder = {
    id: 50,
    tenantId: 1,
    userId: 7,
    orderNo: 'MO120260519ABCDEF',
    status: 'PENDING_PAYMENT',
    totalAmount: 19.9,
    freightAmount: 0,
    discountAmount: 0,
    payAmount: 19.9,
    couponId: null,
    couponCode: null,
    couponDiscountAmount: 0,
    pointsUsed: 0,
    pointDiscountAmount: 0,
    addressSnapshotJson: JSON.stringify(address),
    remark: null,
    pointReward: 19,
    paidAt: null,
    closedAt: null,
    completedAt: null,
    createdAt: new Date('2026-05-19T08:00:00'),
    updatedAt: new Date('2026-05-19T08:00:00'),
    items: [
      {
        id: 60,
        tenantId: 1,
        productId: product.id,
        skuId: sku.id,
        productName: product.name,
        skuName: sku.name,
        cover: product.cover,
        price: sku.price,
        quantity: 1,
        totalAmount: 19.9,
        createdAt: new Date('2026-05-19T08:00:00'),
        review: null,
      },
    ],
    shipment: null,
  };

  const tx = {
    mallProductSku: {
      updateMany: jest.fn(),
    },
    mallOrder: {
      create: jest.fn(),
    },
    coupon: {
      updateMany: jest.fn(),
    },
    pointRecord: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    mallCartItem: {
      deleteMany: jest.fn(),
    },
  };

  const prisma = {
    tenant: {
      findUnique: jest.fn(),
    },
    mallProductSku: {
      findFirst: jest.fn(),
    },
    mallUserAddress: {
      findFirst: jest.fn(),
    },
    mallOrder: {
      findFirst: jest.fn(),
    },
    $transaction: jest.fn(),
  } as any;

  const couponService = {
    getUserPoints: jest.fn(),
    getPointRewardSnapshot: jest.fn(),
    safeAwardPointSnapshotByEvent: jest.fn(),
    triggerRules: jest.fn(),
  } as any;

  const publicCacheService = {
    getMallConfig: jest.fn((_tenantId: number, loader: () => Promise<any>) => loader()),
    getMallCategories: jest.fn((_tenantId: number, loader: () => Promise<any>) => loader()),
    getMallProducts: jest.fn((_tenantId: number, _filters: any, loader: () => Promise<any>) => loader()),
    getMallProductDetail: jest.fn((_tenantId: number, _id: number, loader: () => Promise<any>) => loader()),
    getMallProductReviews: jest.fn((_tenantId: number, _id: number, loader: () => Promise<any>) => loader()),
    invalidateMallPublic: jest.fn(),
  } as any;

  let service: MallService;

  beforeEach(() => {
    jest.clearAllMocks();
    publicCacheService.invalidateMallPublic.mockResolvedValue(0);
    service = new MallService(prisma, publicCacheService, couponService);
    prisma.tenant.findUnique.mockResolvedValue({
      id: 1,
      name: '跃顶',
      mallEnabled: true,
      mallConfig: { enabled: true },
    });
    prisma.mallProductSku.findFirst.mockResolvedValue(sku);
    prisma.mallUserAddress.findFirst.mockResolvedValue(address);
    prisma.mallOrder.findFirst.mockResolvedValue(createdOrder);
    prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));
    couponService.getUserPoints.mockResolvedValue(0);
    couponService.getPointRewardSnapshot.mockResolvedValue({
      eventType: 'MALL_ORDER_COMPLETED',
      points: 19,
      isEnabled: true,
      description: '商城订单完成奖励',
    });
    couponService.safeAwardPointSnapshotByEvent.mockResolvedValue({
      status: 'awarded',
      record: { balance: 19 },
    });
    tx.mallProductSku.updateMany.mockResolvedValue({ count: 1 });
    tx.mallOrder.create.mockResolvedValue(createdOrder);
  });

  it('decrements stock with an atomic stock guard when creating an order', async () => {
    await service.createOrder(1, 7, {
      productId: product.id,
      skuId: sku.id,
      quantity: 1,
      addressId: address.id,
    });

    expect(tx.mallProductSku.updateMany).toHaveBeenCalledWith({
      where: {
        id: sku.id,
        tenantId: 1,
        stock: { gte: 1 },
      },
      data: { stock: { decrement: 1 } },
    });
    expect(tx.mallOrder.create).toHaveBeenCalledTimes(1);
  });

  it('rejects order creation when the atomic stock guard fails', async () => {
    tx.mallProductSku.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(
      service.createOrder(1, 7, {
        productId: product.id,
        skuId: sku.id,
        quantity: 1,
        addressId: address.id,
      }),
    ).rejects.toThrow(new BadRequestException('Insufficient stock for "能量胶"'));

    expect(tx.mallOrder.create).not.toHaveBeenCalled();
  });

  it('invalidates public mall cache after owner settings update', async () => {
    prisma.mallConfig = {
      upsert: jest.fn().mockResolvedValue({
        enabled: true,
        supportExpress: true,
        orderNotice: '',
        afterSalePolicy: '',
        autoConfirmDays: 7,
      }),
    } as any;

    await service.updateSettings(1, { supportExpress: true });

    expect(publicCacheService.invalidateMallPublic).toHaveBeenCalledWith(1);
  });
});
