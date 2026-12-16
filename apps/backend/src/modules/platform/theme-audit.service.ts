/**
 * 文件路径: src/modules/platform/theme-audit.service.ts
 * 功能: 主题审核服务
 */

import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PublicCacheService } from '../../common/redis/public-cache.service';
import { PrismaService } from '../../prisma/prisma.service';
import { QueryThemeAuditDto, AuditThemeDto, BatchAuditThemeDto } from './dto';
import { Prisma, ThemeAuditStatus, UserRole } from '@prisma/client';
import { WechatSecurityService, WechatSecurityCheckResult } from '../../common/services/wechat-security.service';

@Injectable()
export class ThemeAuditService {
  constructor(
    private prisma: PrismaService,
    private readonly publicCacheService: PublicCacheService,
    private wechatSecurityService: WechatSecurityService,
  ) {}

  /**
   * 获取审核列表
   */
  async findAll(query: QueryThemeAuditDto) {
    const { tenantId, status, changeType, auditType, autoAuditStatus, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;

    const where: Prisma.ThemeAuditWhereInput = {};
    if (tenantId) {
      where.tenantId = tenantId;
    }
    if (status) {
      where.status = status as ThemeAuditStatus;
    }
    if (changeType) {
      where.changeType = changeType;
    }
    if (auditType) {
      where.auditType = auditType;
    }
    if (autoAuditStatus) {
      where.autoAuditStatus = autoAuditStatus;
    }

    const [list, total] = await Promise.all([
      this.prisma.themeAudit.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.themeAudit.count({ where }),
    ]);

    // 手动查询关联信息
    const tenantIds = [...new Set(list.map(a => a.tenantId).filter((id) => id > 0))];
    const userIds = [...new Set([...list.map(a => a.submittedBy), ...list.filter(a => a.auditedBy).map(a => a.auditedBy!)])];

    const [tenants, users] = await Promise.all([
      this.prisma.tenant.findMany({
        where: { id: { in: tenantIds } },
        select: { id: true, name: true, logo: true },
      }),
      this.prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, nickname: true, phone: true },
      }),
    ]);

    const tenantMap = new Map(tenants.map(t => [t.id, t]));
    const userMap = new Map(users.map(u => [u.id, u]));

    return {
      list: list.map(a => ({
        ...a,
        tenant: a.tenantId > 0 ? tenantMap.get(a.tenantId) : { id: 0, name: '平台内容', logo: null },
        submitter: userMap.get(a.submittedBy),
        auditor: a.auditedBy ? userMap.get(a.auditedBy) : null,
        beforeData: a.beforeData ? JSON.parse(a.beforeData) : null,
        afterData: JSON.parse(a.afterData),
      })),
      total,
      page,
      pageSize,
    };
  }

  /**
   * 获取审核详情
   */
  async findOne(id: number) {
    const audit = await this.prisma.themeAudit.findUnique({ where: { id } });
    if (!audit) {
      throw new NotFoundException('审核记录不存在');
    }

    const [tenant, submitter, auditor] = await Promise.all([
      audit.tenantId > 0
        ? this.prisma.tenant.findUnique({
            where: { id: audit.tenantId },
            select: { id: true, name: true, logo: true, phone: true },
          })
        : Promise.resolve({ id: 0, name: '平台内容', logo: null, phone: null }),
      this.prisma.user.findUnique({
        where: { id: audit.submittedBy },
        select: { id: true, nickname: true, phone: true },
      }),
      audit.auditedBy
        ? this.prisma.user.findUnique({
            where: { id: audit.auditedBy },
            select: { id: true, nickname: true, phone: true },
          })
        : null,
    ]);

    return {
      ...audit,
      tenant,
      submitter,
      auditor,
      beforeData: audit.beforeData ? JSON.parse(audit.beforeData) : null,
      afterData: JSON.parse(audit.afterData),
    };
  }

  /**
   * 审核主题变更
   */
  async audit(id: number, dto: AuditThemeDto, operatorId: number) {
    const audit = await this.prisma.themeAudit.findUnique({ where: { id } });
    if (!audit) {
      throw new NotFoundException('审核记录不存在');
    }
    if (audit.status !== 'PENDING') {
      throw new BadRequestException('该记录已处理');
    }

    const updatedAudit = await this.prisma.$transaction(async (tx) => {
      // 更新审核记录
      const updated = await tx.themeAudit.update({
        where: { id },
        data: {
          status: dto.status as ThemeAuditStatus,
          auditedBy: operatorId,
          auditedAt: new Date(),
          rejectReason: dto.status === 'REJECTED' ? dto.rejectReason : null,
        },
      });

      // 如果通过，按审核类型应用变更
      if (dto.status === 'APPROVED') {
        await this.applyAuditChange(tx, audit);
      }

      await tx.auditLog.create({
        data: {
          tenantId: audit.tenantId > 0 ? audit.tenantId : null,
          userId: operatorId,
          userRole: UserRole.PLATFORM,
          action: this.resolveAuditAction(audit, dto.status),
          module: 'content_audit',
          targetId: id,
          targetType: 'ThemeAudit',
          beforeData: JSON.stringify({
            status: audit.status,
            autoAuditStatus: audit.autoAuditStatus,
            riskTags: audit.riskTags,
          }),
          afterData: JSON.stringify({
            status: updated.status,
            rejectReason: updated.rejectReason,
          }),
          remark: this.resolveAuditRemark(audit, dto.status),
        },
      });

      return updated;
    });

    if (dto.status === 'APPROVED') {
      if (audit.auditType === 'AGREEMENT') {
        await this.publicCacheService.invalidateAgreement(String(JSON.parse(audit.afterData)?.type || ''));
      } else {
        await this.publicCacheService.invalidateTheme(audit.tenantId);
        await this.publicCacheService.invalidateMallPublic(audit.tenantId);
      }
    }

    return updatedAudit;
  }

  /**
   * 批量审核
   */
  async batchAudit(dto: BatchAuditThemeDto, operatorId: number) {
    const results = [];
    for (const id of dto.ids) {
      try {
        const result = await this.audit(id, { status: dto.status, rejectReason: dto.rejectReason }, operatorId);
        results.push({ id, success: true, data: result });
      } catch (e: any) {
        results.push({ id, success: false, error: e.message });
      }
    }
    return results;
  }

  /**
   * 获取待审核数量
   */
  async getPendingCount() {
    return this.prisma.themeAudit.count({ where: { status: 'PENDING' } });
  }

  /**
   * 提交主题审核(供B端调用)
   */
  async submitAudit(tenantId: number, userId: number, afterData: any, changeType: string) {
    // 获取当前主题作为beforeData
    const currentTheme = await this.prisma.tenantTheme.findUnique({ where: { tenantId } });
    const autoAudit = await this.runAutoAudit(afterData);
    const autoApproved = autoAudit.status === 'PASSED';
    const materialUrl = this.resolveMaterialUrl(afterData);

    const audit = await this.prisma.$transaction(async (tx) => {
      const audit = await tx.themeAudit.create({
        data: {
          tenantId,
          submittedBy: userId,
          beforeData: currentTheme ? JSON.stringify(currentTheme) : null,
          afterData: JSON.stringify(afterData),
          changeType,
          auditType: materialUrl ? 'MATERIAL' : 'THEME',
          materialUrl,
          autoAuditStatus: autoAudit.status,
          autoAuditResult: JSON.stringify(autoAudit.results),
          riskTags: autoAudit.riskTags.join(','),
          status: autoApproved ? 'APPROVED' : 'PENDING',
          auditedAt: autoApproved ? new Date() : null,
        },
      });

      if (autoApproved) {
        await this.applyThemeChange(tx, tenantId, afterData);
      }

      return audit;
    });

    if (autoApproved) {
      await this.publicCacheService.invalidateTheme(tenantId);
      await this.publicCacheService.invalidateMallPublic(tenantId);
    }

    return audit;
  }

  async submitAgreementAudit(userId: number, beforeData: any, afterData: any) {
    const autoAudit = await this.runAgreementAutoAudit(afterData);
    const autoApproved = autoAudit.status === 'PASSED';

    const audit = await this.prisma.$transaction(async (tx) => {
      const audit = await tx.themeAudit.create({
        data: {
          tenantId: 0,
          submittedBy: userId,
          beforeData: beforeData ? JSON.stringify(beforeData) : null,
          afterData: JSON.stringify(afterData),
          changeType: 'agreement',
          auditType: 'AGREEMENT',
          materialUrl: null,
          autoAuditStatus: autoAudit.status,
          autoAuditResult: JSON.stringify(autoAudit.results),
          riskTags: autoAudit.riskTags.join(','),
          status: autoApproved ? 'APPROVED' : 'PENDING',
          auditedBy: autoApproved ? userId : null,
          auditedAt: autoApproved ? new Date() : null,
        },
      });

      if (autoApproved) {
        await this.applyAgreementChange(tx, afterData);
      }

      await tx.auditLog.create({
        data: {
          tenantId: null,
          userId,
          userRole: UserRole.PLATFORM,
          action: 'AGREEMENT_AUDIT_SUBMIT',
          module: 'content_audit',
          targetId: audit.id,
          targetType: 'ThemeAudit',
          beforeData: beforeData ? JSON.stringify(beforeData) : null,
          afterData: JSON.stringify({
            auditType: audit.auditType,
            changeType: audit.changeType,
            auditStatus: audit.status,
            autoAuditStatus: audit.autoAuditStatus,
            agreementType: afterData.type,
          }),
          remark: autoApproved ? '平台协议文案自动审核通过并生效' : '平台协议文案提交人工审核',
        },
      });

      return audit;
    });

    if (autoApproved) {
      await this.publicCacheService.invalidateAgreement(String(afterData?.type || ''));
    }

    return audit;
  }

  private async runAutoAudit(afterData: any): Promise<{
    status: 'PASSED' | 'REVIEW' | 'FAILED';
    results: WechatSecurityCheckResult[];
    riskTags: string[];
  }> {
    const checks: Promise<WechatSecurityCheckResult>[] = [];
    const text = [afterData.storeName, afterData.coachLabel].filter(Boolean).join('\n');
    if (text) {
      checks.push(this.wechatSecurityService.checkText(text));
    }

    for (const url of this.resolveMaterialUrls(afterData)) {
      checks.push(this.wechatSecurityService.checkMedia(url));
    }

    if (checks.length === 0) {
      return { status: 'PASSED', results: [], riskTags: [] };
    }

    const results = await Promise.all(checks);
    const riskTags = results
      .filter((item) => item.decision !== 'PASS')
      .map((item) => item.reason || item.decision);

    if (results.every((item) => item.decision === 'PASS')) {
      return { status: 'PASSED', results, riskTags: [] };
    }

    return {
      status: results.some((item) => item.decision === 'REJECT') ? 'FAILED' : 'REVIEW',
      results,
      riskTags,
    };
  }

  private async runAgreementAutoAudit(afterData: any): Promise<{
    status: 'PASSED' | 'REVIEW' | 'FAILED';
    results: WechatSecurityCheckResult[];
    riskTags: string[];
  }> {
    const text = [afterData.title, afterData.content].filter(Boolean).join('\n');
    if (!text.trim()) {
      return { status: 'PASSED', results: [], riskTags: [] };
    }

    const result = await this.wechatSecurityService.checkText(text);
    if (result.decision === 'PASS') {
      return { status: 'PASSED', results: [result], riskTags: [] };
    }

    return {
      status: result.decision === 'REJECT' ? 'FAILED' : 'REVIEW',
      results: [result],
      riskTags: [result.reason || result.decision],
    };
  }

  private resolveMaterialUrl(afterData: any): string | null {
    return this.resolveMaterialUrls(afterData)[0] || null;
  }

  private resolveMaterialUrls(afterData: any): string[] {
    return ['logoUrl', 'bannerUrl', 'listImage']
      .map((key) => String(afterData?.[key] || '').trim())
      .filter(Boolean);
  }

  private async applyThemeChange(tx: Prisma.TransactionClient, tenantId: number, afterData: any) {
    const themeData = this.pickThemeFields(afterData);
    if (themeData.logoUrl !== undefined) {
      await tx.tenant.update({
        where: { id: tenantId },
        data: { logo: themeData.logoUrl },
      });
    }

    await tx.tenantTheme.upsert({
      where: { tenantId },
      create: {
        tenantId,
        ...themeData,
      },
      update: themeData,
    });
  }

  private async applyAuditChange(tx: Prisma.TransactionClient, audit: any) {
    const afterData = JSON.parse(audit.afterData);
    if (audit.auditType === 'AGREEMENT') {
      await this.applyAgreementChange(tx, afterData);
      return;
    }
    await this.applyThemeChange(tx, audit.tenantId, afterData);
  }

  private async applyAgreementChange(tx: Prisma.TransactionClient, data: any) {
    const type = String(data?.type || '').toUpperCase();
    if (!['USER', 'PRIVACY', 'MERCHANT'].includes(type)) {
      throw new BadRequestException('协议类型无效');
    }

    await (tx as any).platformAgreement.upsert({
      where: { type },
      create: {
        type,
        title: String(data.title || '').trim(),
        content: String(data.content || '').trim(),
        version: String(data.version || '').trim() || null,
        status: Number(data.status ?? 1),
        updatedBy: Number(data.updatedBy || 0) || null,
      },
      update: {
        title: String(data.title || '').trim(),
        content: String(data.content || '').trim(),
        version: String(data.version || '').trim() || null,
        status: Number(data.status ?? 1),
        updatedBy: Number(data.updatedBy || 0) || null,
      },
    });
  }

  private resolveAuditAction(audit: any, status: 'APPROVED' | 'REJECTED') {
    const prefix = audit.auditType === 'AGREEMENT' ? 'AGREEMENT' : 'THEME';
    return `${prefix}_AUDIT_${status === 'APPROVED' ? 'APPROVE' : 'REJECT'}`;
  }

  private resolveAuditRemark(audit: any, status: 'APPROVED' | 'REJECTED') {
    const action = status === 'APPROVED' ? '通过' : '拒绝';
    if (audit.auditType === 'AGREEMENT') return `平台${action}协议文案审核`;
    if (audit.auditType === 'MATERIAL') return `平台${action}图片素材审核`;
    return `平台${action}主题配置审核`;
  }

  private pickThemeFields(data: any) {
    return {
      primaryColor: data.primaryColor,
      secondaryColor: data.secondaryColor,
      backgroundColor: data.backgroundColor,
      isDark: data.isDark,
      coachLabel: data.coachLabel,
      logoUrl: data.logoUrl,
      bannerUrl: data.bannerUrl,
      listImage: data.listImage,
      storeName: data.storeName,
    };
  }
}
