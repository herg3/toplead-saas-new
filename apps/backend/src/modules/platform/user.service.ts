/**
 * 文件路径: src/modules/platform/user.service.ts
 * 功能: 平台用户管理服务
 */

import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { QueryPlatformUserDto, QueryTenantUserGroupDto, UpdatePlatformUserDto, ResetPasswordDto } from './dto';
import { Prisma, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

interface ChangePlatformPasswordDto {
  currentPassword: string;
  newPassword: string;
}

@Injectable()
export class PlatformUserService {
  constructor(private prisma: PrismaService) {}

  /**
   * 获取用户列表
   */
  async findAll(query: QueryPlatformUserDto) {
    const { keyword, role, status, tenantId, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;

    const where: Prisma.UserWhereInput = {};
    if (keyword) {
      where.OR = [
        { phone: { contains: keyword } },
        { nickname: { contains: keyword } },
      ];
    }
    if (role) {
      where.role = role as UserRole;
    }
    if (status !== undefined) {
      where.status = status;
    }
    if (tenantId) {
      where.tenants = { some: { tenantId } };
    }

    const [list, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          phone: true,
          nickname: true,
          avatar: true,
          gender: true,
          role: true,
          status: true,
          lastLoginAt: true,
          createdAt: true,
          tenants: {
            select: {
              tenant: { select: { id: true, name: true } },
              role: true,
            },
          },
        },
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count({ where }),
    ]);

    return { list, total, page, pageSize };
  }

  /**
   * 获取用户详情
   */
  async findOne(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        phone: true,
        nickname: true,
        avatar: true,
        gender: true,
        birthday: true,
        role: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
        tenants: {
          select: {
            tenant: { select: { id: true, name: true, logo: true } },
            role: true,
            createdAt: true,
          },
        },
        bookings: {
          take: 10,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            bookingNo: true,
            status: true,
            createdAt: true,
            schedule: {
              select: {
                course: { select: { name: true } },
              },
            },
          },
        },
        memberCards: {
          take: 10,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            cardNo: true,
            remainingTimes: true,
            expiredAt: true,
            status: true,
            template: { select: { name: true } },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('用户不存在');
    }

    return user;
  }

  async findTenantGroups(query: QueryTenantUserGroupDto) {
    const { keyword, status, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;
    const where: Prisma.TenantWhereInput = {};
    if (keyword?.trim()) {
      const text = keyword.trim();
      where.OR = [
        { name: { contains: text } },
        { phone: { contains: text } },
        { theme: { storeName: { contains: text } } },
      ];
    }
    if (status !== undefined) where.status = status;

    const [list, total] = await Promise.all([
      this.prisma.tenant.findMany({
        where,
        select: {
          id: true,
          name: true,
          phone: true,
          logo: true,
          status: true,
          mallEnabled: true,
          scheduleExportEnabled: true,
          trainingPlanEnabled: true,
          activityEnabled: true,
          courseGroupEnabled: true,
          createdAt: true,
          theme: { select: { storeName: true, listImage: true } },
          users: {
            where: { role: UserRole.OWNER },
            take: 1,
            select: { user: { select: { id: true, phone: true, nickname: true } } },
          },
          _count: { select: { users: true, coaches: true } },
        },
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.tenant.count({ where }),
    ]);

    const tenantIds = list.map((item) => item.id);
    const memberCounts = tenantIds.length
      ? await this.prisma.tenantUser.groupBy({
          by: ['tenantId'],
          where: { tenantId: { in: tenantIds }, role: UserRole.USER },
          _count: true,
        })
      : [];
    const memberCountMap = new Map(memberCounts.map((item) => [item.tenantId, item._count]));

    return {
      list: list.map((tenant) => ({
        id: tenant.id,
        name: tenant.theme?.storeName || tenant.name,
        rawName: tenant.name,
        phone: tenant.phone,
        logo: tenant.logo || tenant.theme?.listImage || '',
        status: tenant.status,
        mallEnabled: tenant.mallEnabled,
        scheduleExportEnabled: tenant.scheduleExportEnabled,
        trainingPlanEnabled: tenant.trainingPlanEnabled,
        activityEnabled: tenant.activityEnabled,
        courseGroupEnabled: tenant.courseGroupEnabled,
        owner: tenant.users[0]?.user || null,
        userCount: tenant._count.users,
        coachCount: tenant._count.coaches,
        memberCount: memberCountMap.get(tenant.id) || 0,
        createdAt: tenant.createdAt,
      })),
      total,
      page,
      pageSize,
    };
  }

  async findTenantCoaches(tenantId: number, query: QueryTenantUserGroupDto) {
    await this.assertTenantExists(tenantId);
    const { keyword, status, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;
    const where: Prisma.CoachWhereInput = { tenantId };
    if (status !== undefined) where.status = status;
    if (keyword?.trim()) {
      const text = keyword.trim();
      where.OR = [
        { name: { contains: text } },
        { specialty: { contains: text } },
        { user: { phone: { contains: text } } },
        { user: { nickname: { contains: text } } },
      ];
    }

    const [list, total] = await Promise.all([
      this.prisma.coach.findMany({
        where,
        include: {
          user: { select: { id: true, phone: true, nickname: true, avatar: true, status: true, lastLoginAt: true } },
          _count: { select: { courses: true, schedules: true, trainingPlans: true } },
        },
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.coach.count({ where }),
    ]);

    return {
      list: list.map((coach) => ({
        id: coach.id,
        userId: coach.userId,
        name: coach.name || coach.user?.nickname || coach.user?.phone || '教练',
        phone: coach.user?.phone || '',
        avatar: coach.avatar || coach.user?.avatar || '',
        specialty: coach.specialty,
        status: coach.status,
        userStatus: coach.user?.status,
        lastLoginAt: coach.user?.lastLoginAt,
        courseCount: coach._count.courses,
        scheduleCount: coach._count.schedules,
        trainingPlanCount: coach._count.trainingPlans,
        createdAt: coach.createdAt,
      })),
      total,
      page,
      pageSize,
    };
  }

  async findTenantMembers(tenantId: number, query: QueryTenantUserGroupDto) {
    await this.assertTenantExists(tenantId);
    const { keyword, status, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;
    const where: Prisma.TenantUserWhereInput = { tenantId, role: UserRole.USER };
    if (keyword?.trim()) {
      const text = keyword.trim();
      where.user = {
        OR: [
          { phone: { contains: text } },
          { nickname: { contains: text } },
        ],
      };
    }
    if (status !== undefined) {
      where.user = { ...(where.user as Prisma.UserWhereInput | undefined), status };
    }

    const [list, total] = await Promise.all([
      this.prisma.tenantUser.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              phone: true,
              nickname: true,
              avatar: true,
              gender: true,
              status: true,
              lastLoginAt: true,
              createdAt: true,
              _count: { select: { bookings: true, memberCards: true, trainingRecords: true } },
            },
          },
        },
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.tenantUser.count({ where }),
    ]);

    return {
      list: list.map((item) => ({
        id: item.user.id,
        phone: item.user.phone,
        nickname: item.user.nickname || item.user.phone || '学员',
        avatar: item.user.avatar || '',
        gender: item.user.gender,
        status: item.user.status,
        lastLoginAt: item.user.lastLoginAt,
        joinedAt: item.createdAt,
        bookingCount: item.user._count.bookings,
        memberCardCount: item.user._count.memberCards,
        trainingRecordCount: item.user._count.trainingRecords,
      })),
      total,
      page,
      pageSize,
    };
  }

  /**
   * 更新用户
   */
  async update(id: number, dto: UpdatePlatformUserDto, operatorId: number) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('用户不存在');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id },
        data: {
          ...(dto.status !== undefined && { status: dto.status }),
          ...(dto.role !== undefined && { role: dto.role as UserRole }),
        },
      });
      await tx.auditLog.create({
        data: {
          userId: operatorId,
          userRole: UserRole.PLATFORM,
          action: 'USER_PERMISSION_UPDATE',
          module: 'user',
          targetId: id,
          targetType: 'User',
          beforeData: JSON.stringify(this.pickUserAuditFields(user)),
          afterData: JSON.stringify(this.pickUserAuditFields(updated)),
          remark: '平台更新账号权限或状态',
        },
      });
      return updated;
    });
  }

  /**
   * 封禁/解封用户
   */
  async toggleStatus(id: number, status: number, operatorId: number) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('用户不存在');
    }
    if (user.role === 'PLATFORM') {
      throw new BadRequestException('不能操作平台管理员');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id },
        data: { status },
      });
      await tx.auditLog.create({
        data: {
          userId: operatorId,
          userRole: UserRole.PLATFORM,
          action: 'USER_STATUS_UPDATE',
          module: 'user',
          targetId: id,
          targetType: 'User',
          beforeData: JSON.stringify({ status: user.status }),
          afterData: JSON.stringify({ status: updated.status }),
          remark: '平台封禁或解封账号',
        },
      });
      return updated;
    });
  }
  async changeOwnPassword(operatorId: number, dto: ChangePlatformPasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: operatorId } });
    if (!user || user.role !== UserRole.PLATFORM) {
      throw new BadRequestException('仅平台管理员可修改平台密码');
    }
    if (!user.password) {
      throw new BadRequestException('当前账号未设置密码');
    }

    const currentPasswordValid = await bcrypt.compare(dto.currentPassword, user.password);
    if (!currentPasswordValid) {
      throw new BadRequestException('当前密码错误');
    }

    const samePassword = await bcrypt.compare(dto.newPassword, user.password);
    if (samePassword) {
      throw new BadRequestException('新密码不能与当前密码相同');
    }

    const password = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { password } });
      await tx.auditLog.create({
        data: {
          userId: operatorId,
          userRole: UserRole.PLATFORM,
          action: 'PLATFORM_PASSWORD_CHANGE',
          module: 'user',
          targetId: user.id,
          targetType: 'User',
          afterData: JSON.stringify({ passwordChanged: true }),
          remark: '平台管理员修改自己的密码',
        },
      });
    });

    return { success: true };
  }

  /**
   * 重置密码
   */
  async resetPassword(id: number, dto: ResetPasswordDto, operatorId: number) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('用户不存在');
    }
    if (user.role !== UserRole.OWNER) {
      throw new BadRequestException('只能重置商家账号密码');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id },
        data: { password: hashedPassword },
      });
      await tx.auditLog.create({
        data: {
          userId: operatorId,
          userRole: UserRole.PLATFORM,
          action: 'USER_PASSWORD_RESET',
          module: 'user',
          targetId: id,
          targetType: 'User',
          beforeData: JSON.stringify({ id: user.id, phone: user.phone, role: user.role }),
          afterData: JSON.stringify({ passwordReset: true }),
          remark: '平台重置账号密码',
        },
      });
      return { id: updated.id, phone: updated.phone, password: dto.password };
    });
  }

/**
   * 获取用户统计
   */
  async getStats() {
    const [total, activeUsers, newUsersThisMonth, roleStats] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { status: 1 } }),
      this.prisma.user.count({
        where: {
          createdAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
        },
      }),
      this.prisma.user.groupBy({
        by: ['role'],
        _count: true,
      }),
    ]);

    return {
      total,
      activeUsers,
      newUsersThisMonth,
      roleStats: roleStats.map(r => ({ role: r.role, count: r._count })),
    };
  }

  /**
   * 创建平台管理员
   */
  async createPlatformAdmin(phone: string, password: string, nickname: string | undefined, operatorId: number) {
    const existing = await this.prisma.user.findUnique({ where: { phone } });
    if (existing) {
      throw new BadRequestException('手机号已存在');
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    return this.prisma.$transaction(async (tx) => {
      const admin = await tx.user.create({
        data: {
          phone,
          password: hashedPassword,
          nickname: nickname || '平台管理员',
          role: UserRole.PLATFORM,
          status: 1,
        },
      });
      await tx.auditLog.create({
        data: {
          userId: operatorId,
          userRole: UserRole.PLATFORM,
          action: 'PLATFORM_ADMIN_CREATE',
          module: 'user',
          targetId: admin.id,
          targetType: 'User',
          afterData: JSON.stringify(this.pickUserAuditFields(admin)),
          remark: '平台创建管理员账号',
        },
      });
      return admin;
    });
  }

  private async assertTenantExists(tenantId: number) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId }, select: { id: true } });
    if (!tenant) throw new NotFoundException('商户不存在');
  }

  private pickUserAuditFields(user: any) {
    return {
      id: user.id,
      phone: user.phone,
      nickname: user.nickname,
      role: user.role,
      status: user.status,
    };
  }
}



