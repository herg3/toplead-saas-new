/**
 * 文件路径: src/modules/platform/audit-log.service.ts
 * 功能: 审计日志服务
 */

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { QueryAuditLogDto, CreateAuditLogDto } from './dto';
import { Prisma, UserRole } from '@prisma/client';

@Injectable()
export class AuditLogService {
  constructor(private prisma: PrismaService) {}

  /**
   * 获取审计日志列表
   */
  async findAll(query: QueryAuditLogDto) {
    const { tenantId, userId, action, module, startDate, endDate, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;

    const where: Prisma.AuditLogWhereInput = {};
    if (tenantId !== undefined) {
      where.tenantId = tenantId;
    }
    if (userId) {
      where.userId = userId;
    }
    if (action) {
      where.action = action;
    }
    if (module) {
      where.module = module;
    }
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(endDate);
    }

    const [list, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    // 查询关联用户和商户信息
    const userIds = [...new Set(list.map(l => l.userId))];
    const tenantIds = [...new Set(list.filter(l => l.tenantId).map(l => l.tenantId!))];

    const [users, tenants] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, nickname: true, phone: true },
      }),
      tenantIds.length > 0
        ? this.prisma.tenant.findMany({
            where: { id: { in: tenantIds } },
            select: { id: true, name: true },
          })
        : [],
    ]);

    const userMap = new Map(users.map(u => [u.id, u]));
    const tenantMap = new Map(tenants.map(t => [t.id, t]));

    return {
      list: list.map(l => ({
        ...l,
        user: userMap.get(l.userId),
        tenant: l.tenantId ? tenantMap.get(l.tenantId) : null,
      })),
      total,
      page,
      pageSize,
    };
  }

  /**
   * 获取日志详情
   */
  async findOne(id: number) {
    const log = await this.prisma.auditLog.findUnique({ where: { id } });
    if (!log) return null;

    const [user, tenant] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: log.userId },
        select: { id: true, nickname: true, phone: true },
      }),
      log.tenantId
        ? this.prisma.tenant.findUnique({
            where: { id: log.tenantId },
            select: { id: true, name: true },
          })
        : null,
    ]);

    return {
      ...log,
      user,
      tenant,
      beforeData: log.beforeData ? JSON.parse(log.beforeData) : null,
      afterData: log.afterData ? JSON.parse(log.afterData) : null,
    };
  }

  /**
   * 创建审计日志
   */
  async create(dto: CreateAuditLogDto) {
    return this.prisma.auditLog.create({
      data: {
        tenantId: dto.tenantId,
        userId: dto.userId,
        userRole: dto.userRole as UserRole,
        action: dto.action,
        module: dto.module,
        targetId: dto.targetId,
        targetType: dto.targetType,
        beforeData: dto.beforeData,
        afterData: dto.afterData,
        ip: dto.ip,
        userAgent: dto.userAgent,
        remark: dto.remark,
      },
    });
  }

  /**
   * 获取操作类型列表
   */
  async getActionTypes() {
    const actions = await this.prisma.auditLog.groupBy({
      by: ['action'],
      _count: true,
    });
    return actions.map(a => ({ action: a.action, count: a._count }));
  }

  /**
   * 获取模块列表
   */
  async getModules() {
    const modules = await this.prisma.auditLog.groupBy({
      by: ['module'],
      _count: true,
    });
    return modules.map(m => ({ module: m.module, count: m._count }));
  }

  /**
   * 导出日志
   */
  async exportLogs(query: QueryAuditLogDto) {
    const { tenantId, userId, action, module, startDate, endDate } = query;

    const where: Prisma.AuditLogWhereInput = {};
    if (tenantId !== undefined) where.tenantId = tenantId;
    if (userId) where.userId = userId;
    if (action) where.action = action;
    if (module) where.module = module;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(endDate);
    }

    const logs = await this.prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 10000, // 最多导出1万条
    });

    // 获取用户和商户信息
    const userIds = [...new Set(logs.map(l => l.userId))];
    const tenantIds = [...new Set(logs.filter(l => l.tenantId).map(l => l.tenantId!))];

    const [users, tenants] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, nickname: true, phone: true },
      }),
      tenantIds.length > 0
        ? this.prisma.tenant.findMany({
            where: { id: { in: tenantIds } },
            select: { id: true, name: true },
          })
        : [],
    ]);

    const userMap = new Map(users.map(u => [u.id, u]));
    const tenantMap = new Map(tenants.map(t => [t.id, t]));

    return logs.map(l => ({
      id: l.id,
      tenantName: l.tenantId ? tenantMap.get(l.tenantId)?.name : '平台',
      userName: userMap.get(l.userId)?.nickname || userMap.get(l.userId)?.phone,
      userRole: l.userRole,
      action: l.action,
      module: l.module,
      targetType: l.targetType,
      targetId: l.targetId,
      ip: l.ip,
      remark: l.remark,
      createdAt: l.createdAt,
    }));
  }
}
