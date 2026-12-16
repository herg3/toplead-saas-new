import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PublicCacheService } from '../../common/redis/public-cache.service';
import { CouponService } from '../coupon/coupon.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateMallAddressDto,
  CreateMallCategoryDto,
  CreateMallOrderDto,
  PreviewMallOrderDto,
  ShipMallOrderDto,
  UpdateMallAddressDto,
  UpdateMallCartItemDto,
  UpdateMallCategoryDto,
  UpdateMallSettingsDto,
  UpsertMallCartItemDto,
  UpsertMallProductDto,
} from './dto';

@Injectable()
export class MallService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly publicCacheService: PublicCacheService,
    private readonly couponService: CouponService,
  ) {}

  private readonly pointsDeductionRate = 100;

  private readonly defaultSettings = {
    supportExpress: true,
    orderNotice: '',
    afterSalePolicy: '',
    autoConfirmDays: 7,
  };

  private async getTenantOrThrow(tenantId: number) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        mallEnabled: true,
        mallConfig: {
          select: {
            enabled: true,
            supportExpress: true,
            orderNotice: true,
            afterSalePolicy: true,
            autoConfirmDays: true,
          },
        },
        theme: {
          select: {
            storeName: true,
            logoUrl: true,
            bannerUrl: true,
            listImage: true,
            primaryColor: true,
            secondaryColor: true,
            backgroundColor: true,
            isDark: true,
          },
        },
      },
    });

    if (!tenant) throw new NotFoundException('Tenant not found');
    return tenant;
  }

  private async getPublicTenantOrThrow(tenantId: number) {
    const tenant = await this.prisma.tenant.findFirst({
      where: { id: tenantId, status: 1 },
      select: {
        id: true,
        name: true,
        mallEnabled: true,
        mallConfig: {
          select: {
            enabled: true,
            supportExpress: true,
            orderNotice: true,
            afterSalePolicy: true,
            autoConfirmDays: true,
          },
        },
        theme: {
          select: {
            storeName: true,
            logoUrl: true,
            bannerUrl: true,
            listImage: true,
            primaryColor: true,
            secondaryColor: true,
            backgroundColor: true,
            isDark: true,
          },
        },
      },
    });

    if (!tenant) throw new NotFoundException('Tenant not found');
    return tenant;
  }

  private isMallEnabled(tenant: { mallEnabled: boolean; mallConfig?: { enabled?: boolean } | null }) {
    return tenant.mallEnabled && (tenant.mallConfig?.enabled ?? true);
  }

  private async ensureMallEnabledForUser(tenantId: number) {
    const tenant = await this.getTenantOrThrow(tenantId);
    if (!this.isMallEnabled(tenant)) throw new BadRequestException('Mall is not enabled');
    return tenant;
  }

  private parseJsonArray(value?: string | null) {
    if (!value) return [];
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private parseJsonObject(value?: string | null) {
    if (!value) return null;
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }

  private stringifyImages(images?: string[]) {
    if (!images?.length) return null;
    const filtered = images.map((item) => item?.trim()).filter((item): item is string => !!item);
    return filtered.length ? JSON.stringify(filtered) : null;
  }

  private buildResponse(
    tenant: any,
    config?: {
      enabled?: boolean;
      supportExpress?: boolean;
      orderNotice?: string | null;
      afterSalePolicy?: string | null;
      autoConfirmDays?: number;
    } | null,
  ) {
    return {
      tenantId: tenant.id,
      tenantName: tenant.theme?.storeName || tenant.name,
      mallEnabled: tenant.mallEnabled && (config?.enabled ?? true),
      settings: {
        supportExpress: config?.supportExpress ?? this.defaultSettings.supportExpress,
        orderNotice: config?.orderNotice ?? this.defaultSettings.orderNotice,
        afterSalePolicy: config?.afterSalePolicy ?? this.defaultSettings.afterSalePolicy,
        autoConfirmDays: config?.autoConfirmDays ?? this.defaultSettings.autoConfirmDays,
      },
      theme: {
        storeName: tenant.theme?.storeName || tenant.name,
        logoUrl: tenant.theme?.logoUrl || '',
        bannerUrl: tenant.theme?.bannerUrl || '',
        listImage: tenant.theme?.listImage || '',
        primaryColor: tenant.theme?.primaryColor || '#d7c690',
        secondaryColor: tenant.theme?.secondaryColor || '#9f905e',
        backgroundColor: tenant.theme?.backgroundColor || '#131313',
        isDark: tenant.theme?.isDark !== false,
      },
    };
  }

  private mapCategory(category: any) {
    return {
      id: category.id,
      name: category.name,
      sortOrder: category.sortOrder,
      status: category.status,
      createdAt: category.createdAt,
      updatedAt: category.updatedAt,
    };
  }

  private mapSku(sku: any) {
    return {
      id: sku.id,
      skuCode: sku.skuCode || '',
      name: sku.name,
      spec: this.parseJsonArray(sku.specJson),
      price: Number(sku.price || 0),
      marketPrice: sku.marketPrice == null ? null : Number(sku.marketPrice),
      stock: sku.stock,
      sales: sku.sales,
      status: sku.status,
      weight: sku.weight == null ? null : Number(sku.weight),
      createdAt: sku.createdAt,
      updatedAt: sku.updatedAt,
    };
  }

  private mapProduct(product: any, includeSkus = false) {
    const skus = Array.isArray(product.skus) ? product.skus : [];
    const primarySku = skus[0] || null;
    return {
      id: product.id,
      categoryId: product.categoryId,
      name: product.name,
      subtitle: product.subtitle || '',
      cover: product.cover || '',
      images: this.parseJsonArray(product.imagesJson),
      detail: product.detail || '',
      type: product.type,
      status: product.status,
      sortOrder: product.sortOrder,
      price: primarySku ? Number(primarySku.price || 0) : 0,
      marketPrice: primarySku?.marketPrice == null ? null : Number(primarySku.marketPrice),
      stock: primarySku?.stock ?? 0,
      sales: primarySku?.sales ?? 0,
      weight: primarySku?.weight == null ? null : Number(primarySku.weight),
      category: product.category ? this.mapCategory(product.category) : null,
      skuId: primarySku?.id ?? null,
      skus: includeSkus ? skus.map((item: any) => this.mapSku(item)) : undefined,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
    };
  }

  private mapAddress(address: any) {
    return {
      id: address.id,
      receiverName: address.receiverName,
      phone: address.phone,
      province: address.province,
      city: address.city,
      district: address.district,
      detail: address.detail,
      postalCode: address.postalCode || '',
      isDefault: address.isDefault,
      createdAt: address.createdAt,
      updatedAt: address.updatedAt,
      fullAddress: `${address.province}${address.city}${address.district}${address.detail}`,
    };
  }

  private mapCartItem(item: any) {
    const product = this.mapProduct(item.product, true);
    const sku = item.sku ? this.mapSku(item.sku) : (product.skus?.[0] || null);
    return {
      id: item.id,
      quantity: item.quantity,
      selected: item.selected,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      product: { ...product, sku },
      subtotal: Number((sku?.price || 0) * item.quantity),
    };
  }

  private mapShipment(shipment?: any | null) {
    if (!shipment) return null;
    return {
      id: shipment.id,
      company: shipment.company,
      trackingNo: shipment.trackingNo,
      remark: shipment.remark || '',
      shippedAt: shipment.shippedAt,
      createdAt: shipment.createdAt,
      updatedAt: shipment.updatedAt,
    };
  }

  private mapReview(review?: any | null) {
    if (!review) return null;
    return {
      id: review.id,
      productId: review.productId,
      orderId: review.orderId,
      orderItemId: review.orderItemId,
      userId: review.userId,
      rating: review.rating,
      content: review.content || '',
      status: review.status,
      reply: review.reply || '',
      rejectReason: review.rejectReason || '',
      repliedAt: review.repliedAt,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
      user: review.user
        ? {
            id: review.user.id,
            nickname: review.user.nickname || '',
            avatar: review.user.avatar || '',
          }
        : undefined,
    };
  }

  private mapPublicReview(review?: any | null) {
    const mapped = this.mapReview(review);
    if (!mapped) return null;
    return {
      ...mapped,
      userId: 0,
      user: mapped.user
        ? {
            id: 0,
            nickname: '匿名用户',
            avatar: '',
          }
        : undefined,
    };
  }

  private mapOrder(order: any, options: { includeUser?: boolean } = {}) {
    return {
      id: order.id,
      orderNo: order.orderNo,
      status: order.status,
      totalAmount: Number(order.totalAmount || 0),
      freightAmount: Number(order.freightAmount || 0),
      discountAmount: Number(order.discountAmount || 0),
      payAmount: Number(order.payAmount || 0),
      paymentMethod: order.paymentMethod || '',
      paymentNo: order.paymentNo || '',
      couponId: order.couponId ?? null,
      couponCode: order.couponCode || '',
      couponDiscountAmount: Number(order.couponDiscountAmount || 0),
      pointsUsed: order.pointsUsed || 0,
      pointDiscountAmount: Number(order.pointDiscountAmount || 0),
      pointReward: order.pointReward,
      remark: order.remark || '',
      paidAt: order.paidAt,
      closedAt: order.closedAt,
      completedAt: order.completedAt,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      address: this.parseJsonObject(order.addressSnapshotJson),
      shipment: this.mapShipment(order.shipment),
      user: options.includeUser && order.user
        ? {
            id: order.user.id,
            nickname: order.user.nickname || '',
            phone: order.user.phone,
            avatar: order.user.avatar || '',
          }
        : undefined,
      items: Array.isArray(order.items)
        ? order.items.map((item: any) => ({
            id: item.id,
            productId: item.productId,
            skuId: item.skuId,
            productName: item.productName,
            skuName: item.skuName,
            cover: item.cover || item.product?.cover || '',
            price: Number(item.price || 0),
            quantity: item.quantity,
            totalAmount: Number(item.totalAmount || 0),
            createdAt: item.createdAt,
            review: this.mapReview(item.review),
          }))
        : [],
    };
  }

  private async findOwnerOrderOrThrow(tenantId: number, id: number) {
    const order = await this.prisma.mallOrder.findFirst({
      where: { id, tenantId },
      include: {
        items: {
          include: {
            product: { select: { cover: true } },
            review: true,
          },
        },
        shipment: true,
        user: {
          select: {
            id: true,
            nickname: true,
            phone: true,
            avatar: true,
          },
        },
      },
    });

    if (!order) throw new NotFoundException('Mall order not found');
    return order;
  }

  private async restoreOrderStock(tx: any, order: { items: Array<{ skuId: number; quantity: number }> }) {
    await Promise.all(
      order.items.map((item) =>
        tx.mallProductSku.update({
          where: { id: item.skuId },
          data: { stock: { increment: item.quantity } },
        }),
      ),
    );
  }

  private async findCategoryOrThrow(tenantId: number, id: number) {
    const category = await this.prisma.mallCategory.findFirst({ where: { id, tenantId } });
    if (!category) throw new NotFoundException('Mall category not found');
    return category;
  }

  private async findProductOrThrow(tenantId: number, id: number) {
    const product = await this.prisma.mallProduct.findFirst({
      where: { id, tenantId },
      include: { category: true, skus: { orderBy: { id: 'asc' } } },
    });
    if (!product) throw new NotFoundException('Mall product not found');
    return product;
  }

  async getSettings(tenantId: number) {
    const [tenant, config] = await Promise.all([
      this.getTenantOrThrow(tenantId),
      this.prisma.mallConfig.findUnique({ where: { tenantId } }),
    ]);
    return this.buildResponse(tenant, config);
  }

  async updateSettings(tenantId: number, dto: UpdateMallSettingsDto) {
    const tenant = await this.getTenantOrThrow(tenantId);
    const config = await this.prisma.mallConfig.upsert({
      where: { tenantId },
      create: {
        tenantId,
        enabled: tenant.mallEnabled,
        supportExpress: dto.supportExpress ?? this.defaultSettings.supportExpress,
        orderNotice: dto.orderNotice ?? this.defaultSettings.orderNotice,
        afterSalePolicy: dto.afterSalePolicy ?? this.defaultSettings.afterSalePolicy,
        autoConfirmDays: dto.autoConfirmDays ?? this.defaultSettings.autoConfirmDays,
      },
      update: {
        enabled: tenant.mallEnabled,
        ...(dto.supportExpress !== undefined && { supportExpress: dto.supportExpress }),
        ...(dto.orderNotice !== undefined && { orderNotice: dto.orderNotice }),
        ...(dto.afterSalePolicy !== undefined && { afterSalePolicy: dto.afterSalePolicy }),
        ...(dto.autoConfirmDays !== undefined && { autoConfirmDays: dto.autoConfirmDays }),
      },
    });
    await this.publicCacheService.invalidateMallPublic(tenantId);
    return this.buildResponse(tenant, config);
  }

  async getPublicConfig(tenantId: number) {
    return this.publicCacheService.getMallConfig(tenantId, async () => {
      const tenant = await this.getPublicTenantOrThrow(tenantId);
      return this.buildResponse(tenant, tenant.mallConfig);
    });
  }

  async getCategories(tenantId: number) {
    const categories = await this.prisma.mallCategory.findMany({
      where: { tenantId },
      orderBy: [{ sortOrder: 'asc' }, { id: 'desc' }],
    });
    return categories.map((item) => this.mapCategory(item));
  }

  async createCategory(tenantId: number, dto: CreateMallCategoryDto) {
    const category = await this.prisma.mallCategory.create({
      data: {
        tenantId,
        name: dto.name.trim(),
        sortOrder: dto.sortOrder ?? 0,
        status: dto.status ?? 1,
      },
    });
    await this.publicCacheService.invalidateMallPublic(tenantId);
    return this.mapCategory(category);
  }

  async updateCategory(tenantId: number, id: number, dto: UpdateMallCategoryDto) {
    await this.findCategoryOrThrow(tenantId, id);
    const category = await this.prisma.mallCategory.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name.trim() }),
        ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
        ...(dto.status !== undefined && { status: dto.status }),
      },
    });
    await this.publicCacheService.invalidateMallPublic(tenantId);
    return this.mapCategory(category);
  }

  async removeCategory(tenantId: number, id: number) {
    await this.findCategoryOrThrow(tenantId, id);
    const productCount = await this.prisma.mallProduct.count({ where: { tenantId, categoryId: id } });
    if (productCount > 0) throw new BadRequestException('Category still contains products');
    await this.prisma.mallCategory.delete({ where: { id } });
    await this.publicCacheService.invalidateMallPublic(tenantId);
    return { success: true };
  }

  async getProducts(tenantId: number, filters: { categoryId?: number; status?: number; keyword?: string } = {}) {
    const where: any = { tenantId };
    if (filters.categoryId !== undefined) where.categoryId = filters.categoryId;
    if (filters.status !== undefined) where.status = filters.status;
    if (filters.keyword) where.OR = [{ name: { contains: filters.keyword } }, { subtitle: { contains: filters.keyword } }];

    const products = await this.prisma.mallProduct.findMany({
      where,
      include: { category: true, skus: { orderBy: { id: 'asc' } } },
      orderBy: [{ sortOrder: 'asc' }, { id: 'desc' }],
    });

    return products.map((item) => this.mapProduct(item, true));
  }

  async getProductDetail(tenantId: number, id: number) {
    const product = await this.findProductOrThrow(tenantId, id);
    return this.mapProduct(product, true);
  }

  async createProduct(tenantId: number, dto: UpsertMallProductDto) {
    const categoryId = dto.categoryId && dto.categoryId > 0 ? dto.categoryId : null;
    if (categoryId) await this.findCategoryOrThrow(tenantId, categoryId);

    const product = await this.prisma.mallProduct.create({
      data: {
        tenantId,
        categoryId,
        name: dto.name.trim(),
        subtitle: dto.subtitle?.trim() || null,
        cover: dto.cover?.trim() || null,
        imagesJson: this.stringifyImages(dto.images),
        detail: dto.detail?.trim() || null,
        type: dto.type ?? 'PHYSICAL',
        status: dto.status ?? 0,
        sortOrder: dto.sortOrder ?? 0,
        skus: {
          create: {
            tenantId,
            skuCode: `SKU-${Date.now()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
            name: 'default',
            price: dto.price,
            marketPrice: dto.marketPrice ?? null,
            stock: dto.stock,
            sales: dto.sales ?? 0,
            weight: dto.weight ?? null,
            status: 1,
          },
        },
      },
      include: { category: true, skus: { orderBy: { id: 'asc' } } },
    });

    await this.publicCacheService.invalidateMallPublic(tenantId);
    return this.mapProduct(product, true);
  }

  async updateProduct(tenantId: number, id: number, dto: UpsertMallProductDto) {
    const current = await this.findProductOrThrow(tenantId, id);
    const categoryId = dto.categoryId && dto.categoryId > 0 ? dto.categoryId : null;
    if (categoryId) await this.findCategoryOrThrow(tenantId, categoryId);

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.mallProduct.update({
        where: { id },
        data: {
          categoryId,
          name: dto.name.trim(),
          subtitle: dto.subtitle?.trim() || null,
          cover: dto.cover?.trim() || null,
          imagesJson: this.stringifyImages(dto.images),
          detail: dto.detail?.trim() || null,
          type: dto.type ?? current.type,
          status: dto.status ?? current.status,
          sortOrder: dto.sortOrder ?? current.sortOrder,
        },
      });

      const primarySku = current.skus[0];
      if (primarySku) {
        await tx.mallProductSku.update({
          where: { id: primarySku.id },
          data: {
            price: dto.price,
            marketPrice: dto.marketPrice ?? null,
            stock: dto.stock,
            sales: dto.sales ?? primarySku.sales,
            weight: dto.weight ?? null,
          },
        });
      } else {
        await tx.mallProductSku.create({
          data: {
            tenantId,
            productId: id,
            skuCode: `SKU-${Date.now()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
            name: 'default',
            price: dto.price,
            marketPrice: dto.marketPrice ?? null,
            stock: dto.stock,
            sales: dto.sales ?? 0,
            weight: dto.weight ?? null,
            status: 1,
          },
        });
      }

      return tx.mallProduct.findUnique({
        where: { id },
        include: { category: true, skus: { orderBy: { id: 'asc' } } },
      });
    });

    if (!updated) throw new NotFoundException('Mall product not found');
    await this.publicCacheService.invalidateMallPublic(tenantId);
    return this.mapProduct(updated, true);
  }

  async removeProduct(tenantId: number, id: number) {
    await this.findProductOrThrow(tenantId, id);
    await this.prisma.mallProduct.delete({ where: { id } });
    await this.publicCacheService.invalidateMallPublic(tenantId);
    return { success: true };
  }

  async getOwnerOrders(tenantId: number, filters: { status?: string; keyword?: string } = {}) {
    const where: any = { tenantId };

    if (filters.status) {
      where.status = filters.status;
    }

    if (filters.keyword) {
      const keyword = filters.keyword.trim();
      where.OR = [
        { orderNo: { contains: keyword } },
        { addressSnapshotJson: { contains: keyword } },
        { user: { is: { phone: { contains: keyword } } } },
        { user: { is: { nickname: { contains: keyword } } } },
        { items: { some: { productName: { contains: keyword } } } },
      ];
    }

    const orders = await this.prisma.mallOrder.findMany({
      where,
      include: {
        items: {
          include: {
            product: { select: { cover: true } },
            review: true,
          },
        },
        shipment: true,
        user: {
          select: {
            id: true,
            nickname: true,
            phone: true,
            avatar: true,
          },
        },
      },
      orderBy: { id: 'desc' },
    });

    return orders.map((item) => this.mapOrder(item, { includeUser: true }));
  }

  async getOwnerOrderDetail(tenantId: number, id: number) {
    const order = await this.findOwnerOrderOrThrow(tenantId, id);
    return this.mapOrder(order, { includeUser: true });
  }

  async shipOrder(tenantId: number, id: number, dto: ShipMallOrderDto) {
    const order = await this.findOwnerOrderOrThrow(tenantId, id);

    if (order.status !== 'PAID') {
      throw new BadRequestException('Only paid orders can be shipped');
    }

    const shippedAt = dto.shippedAt ? new Date(dto.shippedAt) : new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.mallShipment.upsert({
        where: { orderId: id },
        create: {
          tenantId,
          orderId: id,
          company: dto.company.trim(),
          trackingNo: dto.trackingNo.trim(),
          remark: dto.remark?.trim() || null,
          shippedAt,
        },
        update: {
          company: dto.company.trim(),
          trackingNo: dto.trackingNo.trim(),
          remark: dto.remark?.trim() || null,
          shippedAt,
        },
      });

      return tx.mallOrder.update({
        where: { id },
        data: { status: 'SHIPPED' },
        include: {
          items: {
            include: {
              review: true,
            },
          },
          shipment: true,
          user: {
            select: {
              id: true,
              nickname: true,
              phone: true,
              avatar: true,
            },
          },
        },
      });
    });

    return this.mapOrder(updated, { includeUser: true });
  }

  async closeOrder(tenantId: number, id: number) {
    const order = await this.findOwnerOrderOrThrow(tenantId, id);

    if (order.status !== 'PENDING_PAYMENT') {
      throw new BadRequestException('Only pending payment orders can be closed');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await this.restoreOrderStock(tx, order);

      if (order.couponId) {
        await tx.coupon.updateMany({
          where: {
            id: order.couponId,
            tenantId,
            userId: order.userId,
            status: 1,
          },
          data: {
            status: 0,
            usedAt: null,
          },
        });
      }

      if (order.pointsUsed > 0) {
        const currentPoints = await tx.pointRecord.findMany({
          where: { tenantId, userId: order.userId },
          select: { points: true },
        });
        const balance = currentPoints.reduce((sum, item) => sum + item.points, 0) + order.pointsUsed;

        await tx.pointRecord.create({
          data: {
            tenantId,
            userId: order.userId,
            points: order.pointsUsed,
            balance,
            type: 'mall_order_points_refund',
            description: `商城订单关闭退回积分 ${order.orderNo}`,
            relatedId: order.id,
          },
        });
      }

      return tx.mallOrder.update({
        where: { id },
        data: {
          status: 'CLOSED',
          closedAt: new Date(),
        },
        include: {
          items: {
            include: {
              review: true,
            },
          },
          shipment: true,
          user: {
            select: {
              id: true,
              nickname: true,
              phone: true,
              avatar: true,
            },
          },
        },
      });
    });

    return this.mapOrder(updated, { includeUser: true });
  }

  async getPublicCategories(tenantId: number) {
    return this.publicCacheService.getMallCategories(tenantId, async () => {
      const tenant = await this.getPublicTenantOrThrow(tenantId);
      if (!this.isMallEnabled(tenant)) return [];

      const categories = await this.prisma.mallCategory.findMany({
        where: { tenantId, status: 1 },
        orderBy: [{ sortOrder: 'asc' }, { id: 'desc' }],
      });
      return categories.map((item) => this.mapCategory(item));
    });
  }

  async getPublicProducts(tenantId: number, filters: { categoryId?: number; keyword?: string } = {}) {
    return this.publicCacheService.getMallProducts(tenantId, filters, async () => {
      const tenant = await this.getPublicTenantOrThrow(tenantId);
      if (!this.isMallEnabled(tenant)) return [];

      const where: any = { tenantId, status: 1 };
      if (filters.categoryId !== undefined) where.categoryId = filters.categoryId;
      if (filters.keyword) where.OR = [{ name: { contains: filters.keyword } }, { subtitle: { contains: filters.keyword } }];

      const products = await this.prisma.mallProduct.findMany({
        where,
        include: {
          category: true,
          skus: { where: { status: 1 }, orderBy: { id: 'asc' } },
        },
        orderBy: [{ sortOrder: 'asc' }, { id: 'desc' }],
      });

      return products
        .filter((item) => !item.categoryId || item.category?.status === 1)
        .filter((item) => item.skus.length > 0)
        .map((item) => this.mapProduct(item));
    });
  }

  async getPublicProductDetail(tenantId: number, id: number) {
    return this.publicCacheService.getMallProductDetail(tenantId, id, async () => {
      const tenant = await this.getPublicTenantOrThrow(tenantId);
      if (!this.isMallEnabled(tenant)) throw new NotFoundException('Mall is not enabled');

      const product = await this.prisma.mallProduct.findFirst({
        where: { id, tenantId, status: 1 },
        include: {
          category: true,
          skus: { where: { status: 1 }, orderBy: { id: 'asc' } },
        },
      });

      if (!product || (product.categoryId && product.category?.status !== 1) || product.skus.length === 0) {
        throw new NotFoundException('Mall product not found');
      }

      return this.mapProduct(product, true);
    });
  }

  async getPublicProductReviews(tenantId: number, productId: number) {
    return this.publicCacheService.getMallProductReviews(tenantId, productId, async () => {
      const tenant = await this.getPublicTenantOrThrow(tenantId);
      if (!this.isMallEnabled(tenant)) return { list: [], summary: { count: 0, averageRating: 0 } };

      const [reviews, summary] = await Promise.all([
        this.prisma.mallProductReview.findMany({
          where: { tenantId, productId, status: 1 },
          include: {
            user: {
              select: {
                id: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 20,
        }),
        this.prisma.mallProductReview.aggregate({
          where: { tenantId, productId, status: 1 },
          _count: { id: true },
          _avg: { rating: true },
        }),
      ]);

      return {
        list: reviews.map((item) => this.mapPublicReview(item)),
        summary: {
          count: summary._count.id,
          averageRating: Number(summary._avg.rating || 0),
        },
      };
    });
  }

  private async findPurchasableSkuOrThrow(tenantId: number, productId: number, skuId: number) {
    const sku = await this.prisma.mallProductSku.findFirst({
      where: {
        id: skuId,
        tenantId,
        productId,
        status: 1,
        product: {
          tenantId,
          status: 1,
          OR: [{ categoryId: null }, { category: { status: 1 } }],
        },
      },
      include: {
        product: {
          include: {
            category: true,
            skus: { where: { status: 1 }, orderBy: { id: 'asc' } },
          },
        },
      },
    });

    if (!sku) throw new NotFoundException('Mall sku not found');
    return sku;
  }

  private async findAddressOrThrow(tenantId: number, userId: number, id: number) {
    const address = await this.prisma.mallUserAddress.findFirst({ where: { id, tenantId, userId } });
    if (!address) throw new NotFoundException('Mall address not found');
    return address;
  }

  private async findCartItemOrThrow(tenantId: number, userId: number, id: number) {
    const cartItem = await this.prisma.mallCartItem.findFirst({
      where: { id, tenantId, userId },
      include: {
        product: { include: { category: true, skus: { orderBy: { id: 'asc' } } } },
        sku: true,
      },
    });
    if (!cartItem) throw new NotFoundException('Mall cart item not found');
    return cartItem;
  }

  private async resolveCartItems(tenantId: number, userId: number, cartItemIds: number[]) {
    if (!cartItemIds.length) throw new BadRequestException('Please select cart items');

    const items = await this.prisma.mallCartItem.findMany({
      where: { id: { in: cartItemIds }, tenantId, userId },
      include: {
        product: { include: { category: true, skus: { orderBy: { id: 'asc' } } } },
        sku: true,
      },
      orderBy: { id: 'asc' },
    });

    if (items.length !== cartItemIds.length) throw new BadRequestException('Some cart items are invalid');

    for (const item of items) {
      if (item.product.status !== 1 || item.sku.status !== 1) {
        throw new BadRequestException(`Product "${item.product.name}" is unavailable`);
      }
      if (item.product.categoryId && item.product.category?.status !== 1) {
        throw new BadRequestException(`Category for "${item.product.name}" is unavailable`);
      }
      if (item.sku.stock < item.quantity) {
        throw new BadRequestException(`Insufficient stock for "${item.product.name}"`);
      }
    }

    return items;
  }

  private buildOrderPreviewFromCartItems(
    cartItems: any[],
    address: any,
    options: {
      coupon?: any | null;
      usePoints?: number;
      availablePoints?: number;
    } = {},
  ) {
    const items = cartItems.map((item) => ({
      cartItemId: item.id,
      productId: item.productId,
      skuId: item.skuId,
      productName: item.product.name,
      skuName: item.sku.name,
      cover: item.product.cover || '',
      price: Number(item.sku.price || 0),
      quantity: item.quantity,
      totalAmount: Number(item.sku.price || 0) * item.quantity,
    }));

    const totalAmount = items.reduce((sum, item) => sum + item.totalAmount, 0);
    const freightAmount = 0;
    let couponDiscountAmount = 0;

    if (options.coupon) {
      const minOrderAmount = options.coupon.minOrderAmount == null ? 0 : Number(options.coupon.minOrderAmount);
      if (totalAmount < minOrderAmount) {
        throw new BadRequestException('Coupon minimum order amount is not met');
      }

      if (options.coupon.type === 'cash_off') {
        couponDiscountAmount = Math.min(totalAmount + freightAmount, Number(options.coupon.value || 0));
      }

      if (options.coupon.type === 'discount') {
        const discountRate = Number(options.coupon.value || 0);
        couponDiscountAmount = totalAmount * Math.max(0, 1 - discountRate / 10);
      }
    }

    couponDiscountAmount = this.normalizeAmount(couponDiscountAmount);

    const maxPointDiscountAmount = Math.max(0, totalAmount + freightAmount - couponDiscountAmount);
    const availablePoints = Math.max(0, options.availablePoints || 0);
    const requestedPoints = Math.max(0, options.usePoints || 0);
    const pointsUsed = Math.min(
      requestedPoints,
      availablePoints,
      Math.floor(maxPointDiscountAmount * this.pointsDeductionRate),
    );
    const pointDiscountAmount = this.normalizeAmount(pointsUsed / this.pointsDeductionRate);
    const discountAmount = this.normalizeAmount(couponDiscountAmount + pointDiscountAmount);
    const payAmount = this.normalizeAmount(Math.max(0, totalAmount + freightAmount - discountAmount));

    return {
      items,
      totalAmount: this.normalizeAmount(totalAmount),
      freightAmount,
      discountAmount,
      couponDiscountAmount,
      pointDiscountAmount,
      pointsUsed,
      availablePoints,
      payAmount,
      coupon: options.coupon
        ? {
            id: options.coupon.id,
            code: options.coupon.code,
            type: options.coupon.type,
            value: Number(options.coupon.value || 0),
            minOrderAmount: options.coupon.minOrderAmount == null ? 0 : Number(options.coupon.minOrderAmount),
            description: options.coupon.description || options.coupon.rule?.name || '',
          }
        : null,
      address: address ? this.mapAddress(address) : null,
    };
  }

  private async buildBuyNowCartItem(tenantId: number, productId: number, skuId: number, quantity: number) {
    const sku = await this.findPurchasableSkuOrThrow(tenantId, productId, skuId);
    if (sku.stock < quantity) {
      throw new BadRequestException('Insufficient stock');
    }

    return {
      id: 0,
      tenantId,
      userId: 0,
      productId,
      skuId,
      quantity,
      selected: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      product: sku.product,
      sku,
    };
  }

  private async resolvePreviewContext(tenantId: number, userId: number, dto: PreviewMallOrderDto) {
    await this.ensureMallEnabledForUser(tenantId);

    const usingBuyNow = !!dto.productId && !!dto.skuId;
    const cartItems = usingBuyNow
      ? [await this.buildBuyNowCartItem(tenantId, dto.productId!, dto.skuId!, dto.quantity || 1)]
      : await this.resolveCartItems(tenantId, userId, dto.cartItemIds || []);
    const requiresAddress = cartItems.some((item) => item.product.type === 'PHYSICAL');

    let address = null;
    if (dto.addressId) {
      address = await this.findAddressOrThrow(tenantId, userId, dto.addressId);
    } else {
      address = await this.prisma.mallUserAddress.findFirst({
        where: { tenantId, userId },
        orderBy: [{ isDefault: 'desc' }, { id: 'desc' }],
      });
    }

    if (requiresAddress && !address) {
      throw new BadRequestException('Please add a shipping address first');
    }

    const coupon = dto.couponId ? await this.findUsableCouponOrThrow(tenantId, userId, dto.couponId) : null;
    const availablePoints = await this.couponService.getUserPoints(tenantId, userId);
    if ((dto.usePoints || 0) > availablePoints) {
      throw new BadRequestException('Insufficient points');
    }

    return {
      cartItems,
      address,
      coupon,
      availablePoints,
      usePoints: dto.usePoints || 0,
      usingBuyNow,
    };
  }

  private generateOrderNo(tenantId: number) {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const random = Math.random().toString(36).slice(2, 8).toUpperCase();
    return `MO${tenantId}${date}${random}`;
  }

  private normalizeAmount(value: number) {
    return Number(value.toFixed(2));
  }

  private async findUsableCouponOrThrow(tenantId: number, userId: number, couponId: number) {
    const coupon = await this.prisma.coupon.findFirst({
      where: {
        id: couponId,
        tenantId,
        userId,
        status: 0,
        expiredAt: { gt: new Date() },
      },
      include: {
        rule: {
          select: { id: true, name: true },
        },
      },
    });

    if (!coupon) {
      throw new BadRequestException('Coupon is unavailable');
    }

    if (!['cash_off', 'discount'].includes(coupon.type)) {
      throw new BadRequestException('Coupon type is not supported for mall orders');
    }

    return coupon;
  }

  async getCart(tenantId: number, userId: number) {
    await this.ensureMallEnabledForUser(tenantId);

    const cartItems = await this.prisma.mallCartItem.findMany({
      where: { tenantId, userId },
      include: {
        product: { include: { category: true, skus: { orderBy: { id: 'asc' } } } },
        sku: true,
      },
      orderBy: { id: 'desc' },
    });

    const list = cartItems.map((item) => this.mapCartItem(item));
    return {
      list,
      summary: {
        totalCount: list.reduce((sum, item) => sum + item.quantity, 0),
        selectedCount: list.filter((item) => item.selected).reduce((sum, item) => sum + item.quantity, 0),
        selectedAmount: list.filter((item) => item.selected).reduce((sum, item) => sum + item.subtotal, 0),
      },
    };
  }

  async addToCart(tenantId: number, userId: number, dto: UpsertMallCartItemDto) {
    await this.ensureMallEnabledForUser(tenantId);

    const sku = await this.findPurchasableSkuOrThrow(tenantId, dto.productId, dto.skuId);
    if (sku.stock < dto.quantity) throw new BadRequestException('Insufficient stock');

    const existing = await this.prisma.mallCartItem.findFirst({
      where: { tenantId, userId, skuId: dto.skuId },
    });

    if (existing) {
      const nextQuantity = existing.quantity + dto.quantity;
      if (sku.stock < nextQuantity) throw new BadRequestException('Insufficient stock');

      await this.prisma.mallCartItem.update({
        where: { id: existing.id },
        data: {
          quantity: nextQuantity,
          selected: dto.selected ?? existing.selected,
        },
      });

      return this.getCart(tenantId, userId);
    }

    await this.prisma.mallCartItem.create({
      data: {
        tenantId,
        userId,
        productId: dto.productId,
        skuId: dto.skuId,
        quantity: dto.quantity,
        selected: dto.selected ?? true,
      },
    });

    return this.getCart(tenantId, userId);
  }

  async updateCartItem(tenantId: number, userId: number, id: number, dto: UpdateMallCartItemDto) {
    await this.ensureMallEnabledForUser(tenantId);
    const cartItem = await this.findCartItemOrThrow(tenantId, userId, id);

    if (dto.quantity !== undefined && cartItem.sku.stock < dto.quantity) {
      throw new BadRequestException('Insufficient stock');
    }

    await this.prisma.mallCartItem.update({
      where: { id },
      data: {
        ...(dto.quantity !== undefined && { quantity: dto.quantity }),
        ...(dto.selected !== undefined && { selected: dto.selected }),
      },
    });

    return this.getCart(tenantId, userId);
  }

  async removeCartItem(tenantId: number, userId: number, id: number) {
    await this.findCartItemOrThrow(tenantId, userId, id);
    await this.prisma.mallCartItem.delete({ where: { id } });
    return { success: true };
  }

  async getAddresses(tenantId: number, userId: number) {
    const addresses = await this.prisma.mallUserAddress.findMany({
      where: { tenantId, userId },
      orderBy: [{ isDefault: 'desc' }, { id: 'desc' }],
    });
    return addresses.map((item) => this.mapAddress(item));
  }

  async createAddress(tenantId: number, userId: number, dto: CreateMallAddressDto) {
    const hasAny = await this.prisma.mallUserAddress.count({ where: { tenantId, userId } });
    const shouldDefault = dto.isDefault ?? hasAny === 0;

    const address = await this.prisma.$transaction(async (tx) => {
      if (shouldDefault) {
        await tx.mallUserAddress.updateMany({
          where: { tenantId, userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.mallUserAddress.create({
        data: {
          tenantId,
          userId,
          receiverName: dto.receiverName.trim(),
          phone: dto.phone.trim(),
          province: dto.province.trim(),
          city: dto.city.trim(),
          district: dto.district.trim(),
          detail: dto.detail.trim(),
          postalCode: dto.postalCode?.trim() || null,
          isDefault: shouldDefault,
        },
      });
    });

    return this.mapAddress(address);
  }

  async updateAddress(tenantId: number, userId: number, id: number, dto: UpdateMallAddressDto) {
    await this.findAddressOrThrow(tenantId, userId, id);

    await this.prisma.$transaction(async (tx) => {
      if (dto.isDefault === true) {
        await tx.mallUserAddress.updateMany({
          where: { tenantId, userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      await tx.mallUserAddress.update({
        where: { id },
        data: {
          ...(dto.receiverName !== undefined && { receiverName: dto.receiverName.trim() }),
          ...(dto.phone !== undefined && { phone: dto.phone.trim() }),
          ...(dto.province !== undefined && { province: dto.province.trim() }),
          ...(dto.city !== undefined && { city: dto.city.trim() }),
          ...(dto.district !== undefined && { district: dto.district.trim() }),
          ...(dto.detail !== undefined && { detail: dto.detail.trim() }),
          ...(dto.postalCode !== undefined && { postalCode: dto.postalCode.trim() || null }),
          ...(dto.isDefault !== undefined && { isDefault: dto.isDefault }),
        },
      });
    });

    const current = await this.findAddressOrThrow(tenantId, userId, id);
    if (!current.isDefault) {
      const defaultExists = await this.prisma.mallUserAddress.count({ where: { tenantId, userId, isDefault: true } });
      if (defaultExists === 0) {
        await this.prisma.mallUserAddress.update({ where: { id }, data: { isDefault: true } });
      }
    }

    return this.mapAddress(await this.findAddressOrThrow(tenantId, userId, id));
  }

  async removeAddress(tenantId: number, userId: number, id: number) {
    const current = await this.findAddressOrThrow(tenantId, userId, id);
    await this.prisma.mallUserAddress.delete({ where: { id } });

    if (current.isDefault) {
      const nextAddress = await this.prisma.mallUserAddress.findFirst({
        where: { tenantId, userId },
        orderBy: { id: 'desc' },
      });
      if (nextAddress) {
        await this.prisma.mallUserAddress.update({ where: { id: nextAddress.id }, data: { isDefault: true } });
      }
    }

    return { success: true };
  }

  async previewOrder(tenantId: number, userId: number, dto: PreviewMallOrderDto) {
    const { cartItems, address, coupon, availablePoints, usePoints } = await this.resolvePreviewContext(tenantId, userId, dto);
    return this.buildOrderPreviewFromCartItems(cartItems, address, {
      coupon,
      availablePoints,
      usePoints,
    });
  }

  async createOrder(tenantId: number, userId: number, dto: CreateMallOrderDto) {
    const { cartItems, address, coupon, availablePoints, usePoints, usingBuyNow } = await this.resolvePreviewContext(tenantId, userId, dto);
    const preview = this.buildOrderPreviewFromCartItems(cartItems, address, {
      coupon,
      availablePoints,
      usePoints,
    });
    const pointRewardRule = await this.couponService.getPointRewardSnapshot(tenantId, 'MALL_ORDER_COMPLETED');
    const pointReward = pointRewardRule.points;

    const order = await this.prisma.$transaction(async (tx) => {
      for (const item of cartItems) {
        const stockResult = await tx.mallProductSku.updateMany({
          where: {
            id: item.skuId,
            tenantId,
            stock: { gte: item.quantity },
          },
          data: { stock: { decrement: item.quantity } },
        });

        if (stockResult.count === 0) {
          throw new BadRequestException(`Insufficient stock for "${item.product.name}"`);
        }
      }

      const createdOrder = await tx.mallOrder.create({
        data: {
          tenantId,
          userId,
          orderNo: this.generateOrderNo(tenantId),
          status: 'PENDING_PAYMENT',
          totalAmount: preview.totalAmount,
          freightAmount: preview.freightAmount,
          discountAmount: preview.discountAmount,
          payAmount: preview.payAmount,
          couponId: preview.coupon?.id ?? null,
          couponCode: preview.coupon?.code ?? null,
          couponDiscountAmount: preview.couponDiscountAmount,
          pointsUsed: preview.pointsUsed,
          pointDiscountAmount: preview.pointDiscountAmount,
          addressSnapshotJson: JSON.stringify(preview.address),
          remark: dto.remark?.trim() || null,
          pointReward,
          items: {
            create: preview.items.map((item) => ({
              tenantId,
              productId: item.productId,
              skuId: item.skuId,
              productName: item.productName,
              skuName: item.skuName,
              cover: item.cover || null,
              price: item.price,
              quantity: item.quantity,
              totalAmount: item.totalAmount,
            })),
          },
        },
        include: { items: true },
      });

      if (preview.coupon?.id) {
        const couponResult = await tx.coupon.updateMany({
          where: {
            id: preview.coupon.id,
            tenantId,
            userId,
            status: 0,
          },
          data: {
            status: 1,
            usedAt: new Date(),
          },
        });

        if (couponResult.count === 0) {
          throw new BadRequestException('Coupon is unavailable');
        }
      }

      if (preview.pointsUsed > 0) {
        const currentPoints = await tx.pointRecord.findMany({
          where: { tenantId, userId },
          select: { points: true },
        });
        const balance = currentPoints.reduce((sum, item) => sum + item.points, 0) - preview.pointsUsed;
        if (balance < 0) {
          throw new BadRequestException('Insufficient points');
        }

        await tx.pointRecord.create({
          data: {
            tenantId,
            userId,
            points: -preview.pointsUsed,
            balance,
            type: 'mall_order_points_use',
            description: `商城订单抵扣积分 ${createdOrder.orderNo}`,
            relatedId: createdOrder.id,
          },
        });
      }

      if (!usingBuyNow && (dto.cartItemIds || []).length > 0) {
        await tx.mallCartItem.deleteMany({
          where: { id: { in: dto.cartItemIds || [] }, tenantId, userId },
        });
      }

      return createdOrder;
    });

    return this.getOrderDetail(tenantId, userId, order.id);
  }

  async mockPayOrder(tenantId: number, userId: number, id: number) {
    await this.ensureMallEnabledForUser(tenantId);

    const order = await this.prisma.mallOrder.findFirst({
      where: { id, tenantId, userId },
      include: {
        items: {
          include: {
            review: true,
          },
        },
        shipment: true,
      },
    });
    if (!order) throw new NotFoundException('Mall order not found');
    if (order.status !== 'PENDING_PAYMENT') throw new BadRequestException('Order status does not allow mock payment');

    const updated = await this.prisma.$transaction(async (tx) => {
      await Promise.all(
        order.items.map((item) =>
          tx.mallProductSku.update({
            where: { id: item.skuId },
            data: { sales: { increment: item.quantity } },
          }),
        ),
      );

      return tx.mallOrder.update({
        where: { id },
        data: {
          status: 'PAID',
          paymentMethod: 'MOCK',
          paymentNo: `MOCK-${Date.now()}`,
          paidAt: new Date(),
        },
        include: {
          items: {
            include: {
              review: true,
            },
          },
          shipment: true,
        },
      });
    });

    return this.mapOrder(updated);
  }

  async getMyOrders(tenantId: number, userId: number) {
    await this.ensureMallEnabledForUser(tenantId);
    const orders = await this.prisma.mallOrder.findMany({
      where: { tenantId, userId },
      include: {
        items: {
          include: {
            review: true,
          },
        },
        shipment: true,
      },
      orderBy: { id: 'desc' },
    });
    return orders.map((item) => this.mapOrder(item));
  }

  async confirmReceipt(tenantId: number, userId: number, id: number) {
    await this.ensureMallEnabledForUser(tenantId);

    const order = await this.prisma.mallOrder.findFirst({
      where: { id, tenantId, userId },
      include: {
        items: {
          include: {
            review: true,
          },
        },
        shipment: true,
      },
    });

    if (!order) throw new NotFoundException('Mall order not found');
    if (order.status !== 'SHIPPED') {
      throw new BadRequestException('Only shipped orders can be confirmed');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      return tx.mallOrder.update({
        where: { id },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
        },
        include: {
          items: {
            include: {
              review: true,
            },
          },
          shipment: true,
        },
      });
    });

    const awardResult = await this.couponService.safeAwardPointSnapshotByEvent(
      tenantId,
      userId,
      'MALL_ORDER_COMPLETED',
      Number(updated.pointReward || 0),
      {
        relatedId: updated.id,
        description: `商城订单奖励积分 ${updated.orderNo}`,
      },
    );
    if (awardResult.status === 'awarded' && 'record' in awardResult && awardResult.record?.balance > 0) {
      await this.couponService.triggerRules(tenantId, userId, 'points_threshold', awardResult.record.balance);
    }

    return this.mapOrder(updated);
  }

  async createReview(
    tenantId: number,
    userId: number,
    orderId: number,
    dto: { orderItemId: number; rating: number; content: string },
  ) {
    await this.ensureMallEnabledForUser(tenantId);

    const order = await this.prisma.mallOrder.findFirst({
      where: { id: orderId, tenantId, userId, status: 'COMPLETED' },
      include: {
        items: {
          include: {
            review: true,
          },
        },
      },
    });

    if (!order) {
      throw new BadRequestException('Only completed orders can be reviewed');
    }

    const orderItem = order.items.find((item) => item.id === dto.orderItemId);
    if (!orderItem) {
      throw new NotFoundException('Mall order item not found');
    }
    if (orderItem.review) {
      throw new BadRequestException('This item has already been reviewed');
    }

    const rating = Math.max(1, Math.min(5, Number(dto.rating || 5)));
    const content = String(dto.content || '').trim();
    if (!content) {
      throw new BadRequestException('Review content is required');
    }

    return this.mapReview(
      await this.prisma.mallProductReview.create({
        data: {
          tenantId,
          productId: orderItem.productId,
          orderId: order.id,
          orderItemId: orderItem.id,
          userId,
          rating,
          content,
          status: 0,
        },
        include: {
          user: {
            select: {
              id: true,
              nickname: true,
              avatar: true,
            },
          },
        },
      }),
    );
  }

  async getOwnerReviews(tenantId: number, filters: { status?: number; keyword?: string } = {}) {
    const where: any = { tenantId };
    if (filters.status !== undefined) {
      where.status = filters.status;
    }
    if (filters.keyword) {
      const keyword = filters.keyword.trim();
      where.OR = [
        { content: { contains: keyword } },
        { reply: { contains: keyword } },
        { product: { is: { name: { contains: keyword } } } },
        { user: { is: { nickname: { contains: keyword } } } },
        { order: { is: { orderNo: { contains: keyword } } } },
      ];
    }

    const reviews = await this.prisma.mallProductReview.findMany({
      where,
      include: {
        product: {
          select: {
            id: true,
            name: true,
            cover: true,
          },
        },
        user: {
          select: {
            id: true,
            nickname: true,
            avatar: true,
          },
        },
        order: {
          select: {
            id: true,
            orderNo: true,
          },
        },
        orderItem: {
          select: {
            skuName: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return reviews.map((item) => ({
      ...this.mapReview(item),
      product: item.product
        ? {
            id: item.product.id,
            name: item.product.name,
            cover: item.product.cover || '',
          }
        : null,
      order: item.order
        ? {
            id: item.order.id,
            orderNo: item.order.orderNo,
          }
        : null,
      skuName: item.orderItem?.skuName || '',
    }));
  }

  async auditReview(tenantId: number, id: number, dto: { status: number; rejectReason?: string }) {
    const review = await this.prisma.mallProductReview.findFirst({ where: { id, tenantId } });
    if (!review) {
      throw new NotFoundException('Mall review not found');
    }
    if (![1, 2].includes(Number(dto.status))) {
      throw new BadRequestException('Invalid review status');
    }

    const updated = await this.prisma.mallProductReview.update({
        where: { id },
        data: {
          status: dto.status,
          rejectReason: dto.status === 2 ? (dto.rejectReason || '').trim() || '审核未通过' : null,
          auditedAt: new Date(),
        },
        include: {
          user: {
            select: {
              id: true,
              nickname: true,
              avatar: true,
            },
          },
        },
      });
    await this.publicCacheService.invalidateMallPublic(tenantId);
    return this.mapReview(updated);
  }

  async replyReview(tenantId: number, id: number, reply: string) {
    const review = await this.prisma.mallProductReview.findFirst({ where: { id, tenantId } });
    if (!review) {
      throw new NotFoundException('Mall review not found');
    }
    const nextReply = String(reply || '').trim();
    if (!nextReply) {
      throw new BadRequestException('Reply is required');
    }

    const updated = await this.prisma.mallProductReview.update({
        where: { id },
        data: {
          reply: nextReply,
          repliedAt: new Date(),
        },
        include: {
          user: {
            select: {
              id: true,
              nickname: true,
              avatar: true,
            },
          },
        },
      });
    await this.publicCacheService.invalidateMallPublic(tenantId);
    return this.mapReview(updated);
  }

  async getOrderDetail(tenantId: number, userId: number, id: number) {
    const order = await this.prisma.mallOrder.findFirst({
      where: { id, tenantId, userId },
      include: {
        items: {
          include: {
            review: true,
          },
        },
        shipment: true,
      },
    });
    if (!order) throw new NotFoundException('Mall order not found');
    return this.mapOrder(order);
  }
}
