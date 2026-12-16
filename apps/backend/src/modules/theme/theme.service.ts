/**
 * 文件路径: src/modules/theme/theme.service.ts
 * 功能: 店铺主题配置服务
 */

import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PublicCacheService } from '../../common/redis/public-cache.service';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma, UserRole } from '@prisma/client';
import { WechatSecurityService, WechatSecurityCheckResult } from '../../common/services/wechat-security.service';

@Injectable()
export class ThemeService {
  private readonly logger = new Logger(ThemeService.name);
  private readonly legacyAuraPalette = {
    primaryColor: '#9a8b5a',
    secondaryColor: '#c4a35a',
    backgroundColor: '#f5f3ef',
    isDark: false,
  };
  private readonly updatedAuraPalette = {
    primaryColor: '#8B6B4E',
    secondaryColor: '#D8A66F',
    backgroundColor: '#FBF7F1',
    isDark: false,
  };
  
  constructor(
    private prisma: PrismaService,
    private readonly publicCacheService: PublicCacheService,
    private wechatSecurityService: WechatSecurityService,
  ) {}

  async getPublicThemeConfig(tenantId: number) {
    return this.publicCacheService.getThemeConfig(tenantId, () => this.getThemeConfig(tenantId));
  }

  private isLegacyAuraPalette(config: {
    primaryColor?: string | null;
    secondaryColor?: string | null;
    backgroundColor?: string | null;
    isDark?: boolean | null;
  }): boolean {
    return (
      String(config.primaryColor || '').toLowerCase() === this.legacyAuraPalette.primaryColor &&
      String(config.secondaryColor || '').toLowerCase() === this.legacyAuraPalette.secondaryColor &&
      String(config.backgroundColor || '').toLowerCase() === this.legacyAuraPalette.backgroundColor &&
      config.isDark === this.legacyAuraPalette.isDark
    );
  }

  private normalizeThemePalette<T extends {
    primaryColor?: string | null;
    secondaryColor?: string | null;
    backgroundColor?: string | null;
    isDark?: boolean | null;
  }>(config: T): T {
    if (!this.isLegacyAuraPalette(config)) {
      return config;
    }

    return {
      ...config,
      ...this.updatedAuraPalette,
    };
  }

  /**
   * 获取店铺主题配置
   */
  async getThemeConfig(tenantId: number) {
    if (!tenantId || isNaN(tenantId)) {
      throw new BadRequestException('无效的租户ID');
    }
    
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        name: true,
        logo: true,
        mallEnabled: true,
        scheduleExportEnabled: true,
        trainingPlanEnabled: true,
        activityEnabled: true,
        courseGroupEnabled: true,
        theme: true,
      },
    });

    if (!tenant) {
      throw new NotFoundException('租户不存在');
    }

    const config = tenant?.theme;

    if (!config) {
      // 返回默认配置（曜石黑主题）
      return {
        tenantId,
        primaryColor: '#d7c690',
        secondaryColor: '#9f905e',
        backgroundColor: '#131313',
        isDark: true,
        coachLabel: '教练',
        logoUrl: tenant?.logo || '',
        bannerUrl: '',
        listImage: '',
        storeName: tenant?.name || '',
        mallEnabled: tenant.mallEnabled,
        scheduleExportEnabled: tenant.scheduleExportEnabled,
        trainingPlanEnabled: tenant.trainingPlanEnabled,
        activityEnabled: tenant.activityEnabled,
        courseGroupEnabled: tenant.courseGroupEnabled,
      };
    }

    return this.normalizeThemePalette({
      ...config,
      logoUrl: config.logoUrl || tenant?.logo || '',
      storeName: config.storeName || tenant?.name || '',
      mallEnabled: tenant.mallEnabled,
      scheduleExportEnabled: tenant.scheduleExportEnabled,
      trainingPlanEnabled: tenant.trainingPlanEnabled,
      activityEnabled: tenant.activityEnabled,
      courseGroupEnabled: tenant.courseGroupEnabled,
    });
  }

  /**
   * 校验颜色格式并转换为hex
   */
  private normalizeColor(color: string, defaultColor: string = '#d7c690'): string {
    if (!color) return defaultColor;
    
    const trimmed = String(color).trim();
    if (!trimmed) return defaultColor;
    
    // 已经是hex格式
    if (/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/.test(trimmed)) {
      return trimmed;
    }
    
    // 处理rgba/rgb格式
    const rgbaMatch = trimmed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*[\d.]+)?\)/);
    if (rgbaMatch) {
      const r = Math.min(255, Math.max(0, parseInt(rgbaMatch[1]))).toString(16).padStart(2, '0');
      const g = Math.min(255, Math.max(0, parseInt(rgbaMatch[2]))).toString(16).padStart(2, '0');
      const b = Math.min(255, Math.max(0, parseInt(rgbaMatch[3]))).toString(16).padStart(2, '0');
      return `#${r}${g}${b}`;
    }
    
    this.logger.warn(`Invalid color format: ${trimmed}, using default: ${defaultColor}`);
    return defaultColor;
  }

  /**
   * 清理和验证主题配置数据
   */
  private sanitizeThemeData(data: any) {
    const sanitized: any = {};
    
    // 处理颜色字段 - 使用normalizeColor进行标准化
    if (data.primaryColor !== undefined) {
      sanitized.primaryColor = this.normalizeColor(data.primaryColor, '#d7c690');
    }
    
    if (data.secondaryColor !== undefined) {
      sanitized.secondaryColor = this.normalizeColor(data.secondaryColor, '#9f905e');
    }
    
    if (data.backgroundColor !== undefined) {
      sanitized.backgroundColor = this.normalizeColor(data.backgroundColor, '#131313');
    }
    
    // 处理布尔字段
    if (data.isDark !== undefined) {
      sanitized.isDark = Boolean(data.isDark);
    }
    
    // 处理字符串字段 - 确保不是null/undefined
    if (data.logoUrl !== undefined) {
      sanitized.logoUrl = String(data.logoUrl || '');
    }
    
    if (data.bannerUrl !== undefined) {
      sanitized.bannerUrl = String(data.bannerUrl || '');
    }
    
    if (data.listImage !== undefined) {
      sanitized.listImage = String(data.listImage || '');
    }
    
    if (data.storeName !== undefined) {
      sanitized.storeName = String(data.storeName || '').substring(0, 100); // 限制长度
    }

    if (data.coachLabel !== undefined) {
      const coachLabel = String(data.coachLabel || '').trim().substring(0, 20);
      sanitized.coachLabel = coachLabel || '教练';
    }
    
    return sanitized;
  }

  /**
   * 更新店铺主题配置
   */
  async updateThemeConfig(tenantId: number, data: any, userId: number) {
    // 校验tenantId
    if (!tenantId || isNaN(tenantId)) {
      this.logger.warn(`Invalid tenantId for update: ${tenantId}`);
      throw new BadRequestException('无效的租户ID，请重新登录');
    }
    
    try {
      this.logger.log(`Updating theme config for tenant ${tenantId}: ${JSON.stringify(data)}`);
      
      // 清理和验证数据
      const sanitizedData = this.sanitizeThemeData(data);
      
      if (Object.keys(sanitizedData).length === 0) {
        this.logger.warn('No valid data to update');
        // 返回当前配置
        return this.getThemeConfig(tenantId);
      }
      const currentTheme = await this.prisma.tenantTheme.findUnique({
        where: { tenantId },
      });

      const nextData = this.mergeThemeData(currentTheme, sanitizedData);
      const autoAudit = await this.runAutoAudit(nextData);
      const autoApproved = autoAudit.status === 'PASSED';
      const materialUrl = this.resolveMaterialUrl(nextData);

      const result = await this.prisma.$transaction(async (tx) => {
        const audit = await tx.themeAudit.create({
          data: {
            tenantId,
            submittedBy: userId,
            beforeData: currentTheme ? JSON.stringify(currentTheme) : null,
            afterData: JSON.stringify(nextData),
            changeType: this.resolveChangeType(sanitizedData),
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
          await this.applyThemeChange(tx, tenantId, nextData);
        }

        await tx.auditLog.create({
          data: {
            tenantId,
            userId,
            userRole: UserRole.OWNER,
            action: 'THEME_CONFIG_SUBMIT',
            module: 'theme',
            targetId: audit.id,
            targetType: 'ThemeAudit',
            beforeData: currentTheme ? JSON.stringify(this.pickThemeFields(currentTheme)) : null,
            afterData: JSON.stringify({
              changeType: audit.changeType,
              auditStatus: audit.status,
              autoAuditStatus: audit.autoAuditStatus,
              materialUrl: audit.materialUrl,
            }),
            remark: autoApproved ? '商家提交主题配置并自动审核通过' : '商家提交主题配置待审核',
          },
        });

        return audit;
      });

      if (autoApproved) {
        await this.publicCacheService.invalidateTheme(tenantId);
        await this.publicCacheService.invalidateMallPublic(tenantId);
      }

      this.logger.log(`Theme audit submitted for tenant ${tenantId}, status=${result.status}`);
      return {
        auditId: result.id,
        auditStatus: result.status,
        autoAuditStatus: result.autoAuditStatus,
        applied: autoApproved,
        message: autoApproved ? '主题配置已通过自动审核并生效' : '主题配置已提交审核，审核通过后生效',
        config: autoApproved ? await this.getThemeConfig(tenantId) : nextData,
      };
    } catch (error) {
      this.logger.error(`Failed to update theme config: ${error.message}`, error.stack);
      throw new BadRequestException(`保存主题配置失败: ${error.message}`);
    }
  }

  private mergeThemeData(currentTheme: any, sanitizedData: any) {
    return {
      primaryColor: sanitizedData.primaryColor ?? currentTheme?.primaryColor ?? '#d7c690',
      secondaryColor: sanitizedData.secondaryColor ?? currentTheme?.secondaryColor ?? '#9f905e',
      backgroundColor: sanitizedData.backgroundColor ?? currentTheme?.backgroundColor ?? '#131313',
      isDark: sanitizedData.isDark ?? currentTheme?.isDark ?? true,
      coachLabel: sanitizedData.coachLabel ?? currentTheme?.coachLabel ?? '教练',
      logoUrl: sanitizedData.logoUrl ?? currentTheme?.logoUrl ?? '',
      bannerUrl: sanitizedData.bannerUrl ?? currentTheme?.bannerUrl ?? '',
      listImage: sanitizedData.listImage ?? currentTheme?.listImage ?? '',
      storeName: sanitizedData.storeName ?? currentTheme?.storeName ?? '',
    };
  }

  private resolveChangeType(data: any): string {
    const imageFields = ['logoUrl', 'bannerUrl', 'listImage'];
    const changedKeys = Object.keys(data);
    if (changedKeys.some((key) => imageFields.includes(key))) return 'material';
    if (changedKeys.some((key) => ['primaryColor', 'secondaryColor', 'backgroundColor', 'isDark'].includes(key))) {
      return 'theme';
    }
    if (changedKeys.some((key) => ['storeName', 'coachLabel'].includes(key))) return 'name';
    return 'all';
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

  /**
   * 获取可用模板列表
   */
  async getTemplates() {
    return [
      {
        id: 'default',
        name: '经典模板',
        description: '简洁大气的经典布局',
        preview: '/templates/default.png',
      },
      {
        id: 'modern',
        name: '现代模板',
        description: '时尚现代的卡片风格',
        preview: '/templates/modern.png',
      },
      {
        id: 'minimal',
        name: '极简模板',
        description: '极简主义设计风格',
        preview: '/templates/minimal.png',
      },
    ];
  }
}
