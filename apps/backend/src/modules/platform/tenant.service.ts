/**
 * 文件路径: src/modules/platform/tenant.service.ts
 * 功能: 商户管理服务
 */

import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PublicCacheService } from '../../common/redis/public-cache.service';
import { PrismaService } from '../../prisma/prisma.service';
import { QueryTenantDto, CreateTenantDto, UpdateTenantDto, QueryTenantApplicationDto, AuditTenantApplicationDto, CreateTenantApplicationDto, UpdateTenantFeaturesDto } from './dto';
import { Prisma, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';

/** 生成唯一邀请码 (6位大写字母+数字) */
function generateInviteCode(): string {
  return randomBytes(4).toString('hex').toUpperCase();
}

@Injectable()
export class TenantService {
  constructor(
    private prisma: PrismaService,
    private readonly publicCacheService: PublicCacheService,
  ) {}

  /**
   * 获取商户列表
   */
  async findAll(query: QueryTenantDto) {
    const { keyword, status, planId, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;

    const where: Prisma.TenantWhereInput = {};
    if (keyword) {
      where.OR = [
        { name: { contains: keyword } },
        { phone: { contains: keyword } },
      ];
    }
    if (status !== undefined) {
      where.status = status;
    }

    const [list, total] = await Promise.all([
      this.prisma.tenant.findMany({
        where,
        include: {
          theme: true,
          subscriptions: {
            where: { status: 1 },
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: { plan: true },
          },
          _count: {
            select: {
              users: true,
              courses: true,
              coaches: true,
              bookings: true,
            },
          },
        },
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.tenant.count({ where }),
    ]);

    return {
      list: list.map(t => ({
        ...t,
        currentPlan: t.subscriptions[0]?.plan || null,
        currentSubscription: t.subscriptions[0] || null,
      })),
      total,
      page,
      pageSize,
    };
  }

  /**
   * 获取商户详情
   */
  async findOne(id: number) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id },
      include: {
        theme: true,
        subscriptions: {
          orderBy: { createdAt: 'desc' },
          include: { plan: true },
        },
        users: {
          include: {
            user: {
              select: { id: true, phone: true, nickname: true, avatar: true, role: true, status: true, lastLoginAt: true },
            },
          },
        },
        _count: {
          select: {
            courses: true,
            coaches: true,
            bookings: true,
            memberCards: true,
          },
        },
      },
    });

    if (!tenant) {
      throw new NotFoundException('商户不存在');
    }

    return tenant;
  }

  /**
   * 创建商户
   */
  async create(dto: CreateTenantDto, operatorId: number) {
    return this.prisma.$transaction(async (tx) => {
      // 自动生成邀请码
      let inviteCode: string;
      let codeExists = true;
      do {
        inviteCode = generateInviteCode();
        const existing = await tx.tenant.findFirst({ where: { inviteCode } });
        codeExists = !!existing;
      } while (codeExists);

      // 创建商户
      const tenant = await tx.tenant.create({
        data: {
          name: dto.name,
          phone: dto.phone ?? dto.contactPhone,
          address: dto.address,
          description: dto.description,
          businessHours: dto.businessHours,
          mallEnabled: dto.mallEnabled ?? false,
          scheduleExportEnabled: dto.scheduleExportEnabled ?? false,
          trainingPlanEnabled: dto.trainingPlanEnabled ?? false,
          activityEnabled: dto.activityEnabled ?? false,
          courseGroupEnabled: dto.courseGroupEnabled ?? true,
          expiredAt: dto.expiredAt ? new Date(dto.expiredAt) : null,
          status: 1,
          inviteCode,
        },
      });

      // 创建默认主题
      await tx.tenantTheme.create({
        data: {
          tenantId: tenant.id,
          storeName: dto.name,
          listImage: dto.listImage || undefined,
        },
      });

      await tx.mallConfig.create({
        data: {
          tenantId: tenant.id,
          enabled: dto.mallEnabled ?? false,
        },
      });

      // 如果提供了老板手机号，或平台表单提供了联系人电话，创建账号并关联
      const ownerPhone = dto.ownerPhone ?? dto.contactPhone;
      if (ownerPhone) {
        let owner = await tx.user.findUnique({ where: { phone: ownerPhone } });
        if (!owner) {
          const hashedPassword = await bcrypt.hash('888888', 10);
          owner = await tx.user.create({
            data: {
              phone: ownerPhone,
              nickname: dto.contactName,
              password: hashedPassword,
              role: UserRole.OWNER,
              status: 1,
            },
          });
        }
        await tx.tenantUser.create({
          data: {
            tenantId: tenant.id,
            userId: owner.id,
            role: UserRole.OWNER,
          },
        });
      }

      // 如果指定了套餐，创建订阅
      if (dto.planId) {
        const plan = await tx.subscriptionPlan.findUnique({ where: { id: dto.planId } });
        if (plan) {
          const expiredAt = dto.expiredAt ? new Date(dto.expiredAt) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
          await tx.tenantSubscription.create({
            data: {
              tenantId: tenant.id,
              planId: dto.planId,
              expiredAt,
              amount: plan.price,
              status: 1,
            },
          });
        }
      }

      await tx.auditLog.create({
        data: {
          tenantId: tenant.id,
          userId: operatorId,
          userRole: UserRole.PLATFORM,
          action: 'TENANT_CREATE',
          module: 'tenant',
          targetId: tenant.id,
          targetType: 'Tenant',
          afterData: JSON.stringify(this.pickTenantAuditFields(tenant)),
          remark: '平台创建店铺',
        },
      });

      return tenant;
    });
  }

  /**
   * 更新商户
   */
  async update(id: number, dto: UpdateTenantDto, operatorId: number) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id } });
    if (!tenant) {
      throw new NotFoundException('商户不存在');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.tenant.update({
        where: { id },
        data: {
          ...(dto.name !== undefined && { name: dto.name }),
          ...((dto.phone ?? dto.contactPhone) !== undefined && { phone: dto.phone ?? dto.contactPhone }),
          ...(dto.address !== undefined && { address: dto.address }),
          ...(dto.description !== undefined && { description: dto.description }),
          ...(dto.businessHours !== undefined && { businessHours: dto.businessHours }),
          ...(dto.mallEnabled !== undefined && { mallEnabled: dto.mallEnabled }),
          ...(dto.scheduleExportEnabled !== undefined && { scheduleExportEnabled: dto.scheduleExportEnabled }),
          ...(dto.trainingPlanEnabled !== undefined && { trainingPlanEnabled: dto.trainingPlanEnabled }),
          ...(dto.activityEnabled !== undefined && { activityEnabled: dto.activityEnabled }),
          ...(dto.courseGroupEnabled !== undefined && { courseGroupEnabled: dto.courseGroupEnabled }),
          ...(dto.status !== undefined && { status: dto.status }),
          ...(dto.expiredAt !== undefined && { expiredAt: new Date(dto.expiredAt) }),
        },
      });

      if (dto.mallEnabled !== undefined) {
        await tx.mallConfig.upsert({
          where: { tenantId: id },
          create: {
            tenantId: id,
            enabled: dto.mallEnabled,
          },
          update: {
            enabled: dto.mallEnabled,
          },
        });
      }

      if (dto.name !== undefined || dto.listImage !== undefined) {
        await tx.tenantTheme.upsert({
          where: { tenantId: id },
          create: {
            tenantId: id,
            storeName: dto.name ?? tenant.name,
            listImage: dto.listImage,
          },
          update: {
            ...(dto.name !== undefined && { storeName: dto.name }),
            ...(dto.listImage !== undefined && { listImage: dto.listImage }),
          },
        });
      }
      await tx.auditLog.create({
        data: {
          tenantId: id,
          userId: operatorId,
          userRole: UserRole.PLATFORM,
          action: 'TENANT_UPDATE',
          module: 'tenant',
          targetId: id,
          targetType: 'Tenant',
          beforeData: JSON.stringify(this.pickTenantAuditFields(tenant)),
          afterData: JSON.stringify(this.pickTenantAuditFields(updated)),
          remark: '平台更新店铺资料',
        },
      });

      return updated;
    });

    await this.invalidateTenantPublicCaches(id);
    return updated;
  }

  async updateFeatures(id: number, dto: UpdateTenantFeaturesDto, operatorId: number) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id } });
    if (!tenant) {
      throw new NotFoundException('商户不存在');
    }

    const data: Prisma.TenantUpdateInput = {};
    if (dto.mallEnabled !== undefined) data.mallEnabled = dto.mallEnabled;
    if (dto.scheduleExportEnabled !== undefined) data.scheduleExportEnabled = dto.scheduleExportEnabled;
    if (dto.trainingPlanEnabled !== undefined) data.trainingPlanEnabled = dto.trainingPlanEnabled;
    if (dto.activityEnabled !== undefined) data.activityEnabled = dto.activityEnabled;
    if (dto.courseGroupEnabled !== undefined) data.courseGroupEnabled = dto.courseGroupEnabled;

    const updated = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.tenant.update({ where: { id }, data });
      if (dto.mallEnabled !== undefined) {
        await tx.mallConfig.upsert({
          where: { tenantId: id },
          create: { tenantId: id, enabled: dto.mallEnabled },
          update: { enabled: dto.mallEnabled },
        });
      }
      await tx.auditLog.create({
        data: {
          tenantId: id,
          userId: operatorId,
          userRole: UserRole.PLATFORM,
          action: 'TENANT_FEATURES_UPDATE',
          module: 'tenant',
          targetId: id,
          targetType: 'Tenant',
          beforeData: JSON.stringify(this.pickTenantFeatureFields(tenant)),
          afterData: JSON.stringify(this.pickTenantFeatureFields(updated)),
          remark: '平台更新店铺功能开关',
        },
      });
      return updated;
    });

    await this.invalidateTenantPublicCaches(id);
    return updated;
  }

  /**
   * 停用/启用商户
   */
  async toggleStatus(id: number, status: number, operatorId: number) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id } });
    if (!tenant) {
      throw new NotFoundException('商户不存在');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.tenant.update({
        where: { id },
        data: { status },
      });
      await tx.auditLog.create({
        data: {
          tenantId: id,
          userId: operatorId,
          userRole: UserRole.PLATFORM,
          action: 'TENANT_STATUS_UPDATE',
          module: 'tenant',
          targetId: id,
          targetType: 'Tenant',
          beforeData: JSON.stringify({ status: tenant.status }),
          afterData: JSON.stringify({ status: updated.status }),
          remark: '平台更新店铺状态',
        },
      });
      return updated;
    });

    await this.invalidateTenantPublicCaches(id);
    return updated;
  }

  /**
   * 获取商户统计
   */
  async getStats(tenantId: number) {
    const [userCount, courseCount, coachCount, bookingCount, memberCardCount] = await Promise.all([
      this.prisma.tenantUser.count({ where: { tenantId } }),
      this.prisma.course.count({ where: { tenantId } }),
      this.prisma.coach.count({ where: { tenantId } }),
      this.prisma.booking.count({ where: { tenantId } }),
      this.prisma.memberCard.count({ where: { tenantId } }),
    ]);

    return { userCount, courseCount, coachCount, bookingCount, memberCardCount };
  }

  /**
   * 获取入驻申请列表
   */
  async findApplications(query: QueryTenantApplicationDto) {
    const { status, keyword, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;

    const where: Prisma.TenantApplicationWhereInput = {};
    if (status !== undefined) {
      where.status = status;
    }
    if (keyword) {
      where.OR = [
        { name: { contains: keyword } },
        { contactPhone: { contains: keyword } },
        { contactName: { contains: keyword } },
      ];
    }

    const [list, total] = await Promise.all([
      this.prisma.tenantApplication.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.tenantApplication.count({ where }),
    ]);

    return { list, total, page, pageSize };
  }

  /**
   * 审核入驻申请
   */
  async auditApplication(id: number, dto: AuditTenantApplicationDto, operatorId: number) {
    const application = await this.prisma.tenantApplication.findUnique({ where: { id } });
    if (!application) {
      throw new NotFoundException('申请不存在');
    }
    if (application.status !== 0) {
      throw new BadRequestException('申请已处理');
    }

    if (dto.status === 1) {
      // 通过 - 创建商户
      return this.prisma.$transaction(async (tx) => {
        // 创建商户
        const tenant = await tx.tenant.create({
          data: {
            name: application.name,
            phone: application.contactPhone,
            address: application.address,
            description: application.description,
            status: 1, // 自动上线到小程序
            expiredAt: dto.expiredAt ? new Date(dto.expiredAt) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          },
        });

        // 创建主题配置
        await tx.tenantTheme.create({
          data: {
            tenantId: tenant.id,
            storeName: application.name,
            primaryColor: '#1890ff', // 默认主题色
            secondaryColor: '#52c41a',
          },
        });

        // 创建老板账号（默认密码：123456）
        const hashedPassword = await bcrypt.hash('123456', 10);
        let owner = await tx.user.findUnique({ where: { phone: application.contactPhone } });
        if (!owner) {
          owner = await tx.user.create({
            data: {
              phone: application.contactPhone,
              nickname: application.contactName,
              password: hashedPassword,
              role: UserRole.OWNER,
              status: 1,
            },
          });
        }
        await tx.tenantUser.create({
          data: {
            tenantId: tenant.id,
            userId: owner.id,
            role: UserRole.OWNER,
          },
        });

        // 创建订阅
        if (dto.planId) {
          const plan = await tx.subscriptionPlan.findUnique({ where: { id: dto.planId } });
          if (plan) {
            await tx.tenantSubscription.create({
              data: {
                tenantId: tenant.id,
                planId: dto.planId,
                expiredAt: dto.expiredAt ? new Date(dto.expiredAt) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                amount: plan.price,
                status: 1,
              },
            });
          }
        }

        // 更新申请
        await tx.tenantApplication.update({
          where: { id },
          data: {
            status: 1,
            auditedBy: operatorId,
            auditedAt: new Date(),
            tenantId: tenant.id,
          },
        });

        await tx.auditLog.create({
          data: {
            tenantId: tenant.id,
            userId: operatorId,
            userRole: UserRole.PLATFORM,
            action: 'TENANT_APPLICATION_APPROVE',
            module: 'tenant_application',
            targetId: id,
            targetType: 'TenantApplication',
            beforeData: JSON.stringify({ status: application.status }),
            afterData: JSON.stringify({ status: 1, tenantId: tenant.id }),
            remark: '平台通过入驻申请',
          },
        });

        return tenant;
      });
    } else {
      // 拒绝
      return this.prisma.$transaction(async (tx) => {
        const updated = await tx.tenantApplication.update({
          where: { id },
          data: {
            status: 2,
            auditedBy: operatorId,
            auditedAt: new Date(),
            rejectReason: dto.rejectReason,
          },
        });
        await tx.auditLog.create({
          data: {
            userId: operatorId,
            userRole: UserRole.PLATFORM,
            action: 'TENANT_APPLICATION_REJECT',
            module: 'tenant_application',
            targetId: id,
            targetType: 'TenantApplication',
            beforeData: JSON.stringify({ status: application.status }),
            afterData: JSON.stringify({ status: updated.status, rejectReason: updated.rejectReason }),
            remark: '平台拒绝入驻申请',
          },
        });
        return updated;
      });
    }
  }

  /**
   * 获取所有商户(简略列表，用于下拉选择)
   */
  async findAllSimple() {
    return this.prisma.tenant.findMany({
      where: { status: 1 },
      select: {
        id: true,
        name: true,
        logo: true,
        mallEnabled: true,
        scheduleExportEnabled: true,
        trainingPlanEnabled: true,
        activityEnabled: true,
        courseGroupEnabled: true,
      },
      orderBy: { name: 'asc' },
    });
  }

  // ==================== 公开接口 ====================

  /**
   * 验证邀请码
   */
  async verifyInviteCode(inviteCode: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: { inviteCode: inviteCode.trim().toUpperCase(), status: 1 },
      select: {
        id: true,
        name: true,
        mallEnabled: true,
        scheduleExportEnabled: true,
        trainingPlanEnabled: true,
        activityEnabled: true,
        courseGroupEnabled: true,
        theme: { select: { storeName: true } },
      },
    });
    if (!tenant) {
      return { valid: false };
    }
    return {
      valid: true,
      tenantId: tenant.id,
      tenantName: tenant.theme?.storeName || tenant.name,
    };
  }

  /**
   * 获取已上线商户列表(小程序用)
   */
  async findPublicTenants() {
    const list = await this.prisma.tenant.findMany({
      where: { status: 1 },
      select: {
        id: true,
        name: true,
        logo: true,
        mallEnabled: true,
        scheduleExportEnabled: true,
        trainingPlanEnabled: true,
        activityEnabled: true,
        courseGroupEnabled: true,
        address: true,
        description: true,
        theme: {
          select: {
            primaryColor: true,
            secondaryColor: true,
            logoUrl: true,
            bannerUrl: true,
            listImage: true,
            storeName: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return list;
  }

  /**
   * 获取单个商户详情(公开)
   */
  async findPublicTenantDetail(id: number) {
    const tenant = await this.prisma.tenant.findFirst({
      where: { id, status: 1 },
      select: {
        id: true,
        name: true,
        logo: true,
        mallEnabled: true,
        scheduleExportEnabled: true,
        trainingPlanEnabled: true,
        activityEnabled: true,
        courseGroupEnabled: true,
        phone: true,
        address: true,
        description: true,
        businessHours: true,
        theme: {
          select: {
            primaryColor: true,
            secondaryColor: true,
            logoUrl: true,
            bannerUrl: true,
            listImage: true,
            storeName: true,
          },
        },
      },
    });
    if (!tenant) {
      throw new NotFoundException('商户不存在或未上线');
    }
    return tenant;
  }

  /**
   * 提交入驻申请
   */
  async createApplication(dto: CreateTenantApplicationDto) {
    // 检查手机号是否已申请且待审核
    const existing = await this.prisma.tenantApplication.findFirst({
      where: {
        contactPhone: dto.contactPhone,
        status: 0,
      },
    });
    if (existing) {
      throw new BadRequestException('您已提交过申请，请等待审核');
    }

    // 验证邀请码
    let invitedBy: string | undefined;
    if (dto.inviteCode) {
      const verifyResult = await this.verifyInviteCode(dto.inviteCode);
      if (verifyResult.valid) {
        invitedBy = verifyResult.tenantName;
      }
    }

    return this.prisma.tenantApplication.create({
      data: {
        name: dto.name,
        contactName: dto.contactName,
        contactPhone: dto.contactPhone,
        email: dto.email,
        address: dto.address,
        businessLicense: dto.businessLicense,
        description: dto.description,
        inviteCode: dto.inviteCode || undefined,
        invitedBy: invitedBy,
        status: 0,
      },
    });
  }

  /**
   * 获取商户邀请的商家列表（通过审核通过的申请）
   */
  async getInvitees(tenantId: number) {
    // 获取该租户的邀请码
    const tenant = await this.prisma.tenant.findFirst({
      where: { id: tenantId },
      select: { name: true, inviteCode: true },
    });

    if (!tenant || !tenant.inviteCode) {
      return { total: 0, list: [] };
    }

    // 查询使用该邀请码且审核通过的申请
    const applications = await this.prisma.tenantApplication.findMany({
      where: {
        inviteCode: tenant.inviteCode,
        status: 1, // 1=审核通过
        tenantId: { not: null }, // 有关联的租户 ID
      },
      orderBy: { createdAt: 'desc' },
    });

    const tenantIds = applications
      .map((app) => app.tenantId)
      .filter((id): id is number => id !== null);

    const relatedTenants = tenantIds.length
      ? await this.prisma.tenant.findMany({
          where: { id: { in: tenantIds } },
          select: {
            id: true,
            name: true,
            phone: true,
            address: true,
            status: true,
            createdAt: true,
            theme: {
              select: {
                storeName: true,
                listImage: true,
              },
            },
          },
        })
      : [];

    const tenantMap = new Map(relatedTenants.map((item) => [item.id, item]));

    const list = applications
      .map((app) => {
        const relatedTenant = app.tenantId ? tenantMap.get(app.tenantId) : null;
        if (!relatedTenant) {
          return null;
        }

        return {
          id: relatedTenant.id,
          name: relatedTenant.name,
          storeName: relatedTenant.theme?.storeName || relatedTenant.name,
          phone: relatedTenant.phone,
          address: relatedTenant.address,
          status: relatedTenant.status,
          listImage: relatedTenant.theme?.listImage,
          appliedAt: app.createdAt,
          enrolledAt: relatedTenant.createdAt,
        };
      })
      .filter((item): item is NonNullable<typeof item> => !!item);

    return {
      total: list.length,
      list,
    };
  }

  private pickTenantAuditFields(tenant: any) {
    return {
      id: tenant.id,
      name: tenant.name,
      phone: tenant.phone,
      address: tenant.address,
      status: tenant.status,
      expiredAt: tenant.expiredAt,
      ...this.pickTenantFeatureFields(tenant),
    };
  }

  private pickTenantFeatureFields(tenant: any) {
    return {
      mallEnabled: Boolean(tenant.mallEnabled),
      scheduleExportEnabled: Boolean(tenant.scheduleExportEnabled),
      trainingPlanEnabled: Boolean(tenant.trainingPlanEnabled),
      activityEnabled: Boolean(tenant.activityEnabled),
      courseGroupEnabled: tenant.courseGroupEnabled !== false,
    };
  }

  private async invalidateTenantPublicCaches(tenantId: number) {
    await this.publicCacheService.invalidateTheme(tenantId);
    await this.publicCacheService.invalidateMallPublic(tenantId);
    await this.publicCacheService.invalidateActivityPublic(tenantId);
  }
}
