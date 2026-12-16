import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  UpdateBookingRulesDto,
  UpdateBusinessHoursDto,
  UpdateNotificationSettingsDto,
  UpdateTenantInfoDto,
} from './dto/settings.dto';

type BookingRulesConfig = Required<UpdateBookingRulesDto>;
type NotificationSettingsConfig = Required<UpdateNotificationSettingsDto>;
type BusinessHoursConfig = {
  enabled: boolean;
  days: NonNullable<UpdateBusinessHoursDto['days']>;
};
type SystemConfigValue =
  | BookingRulesConfig
  | UpdateBookingRulesDto
  | NotificationSettingsConfig
  | UpdateNotificationSettingsDto
  | BusinessHoursConfig
  | UpdateBusinessHoursDto;

@Injectable()
export class SettingsService {
  constructor(private prisma: PrismaService) {}

  private readonly defaultBookingRules = {
    advanceBookingHours: 24,
    latestBookingHours: 2,
    dailyBookingLimit: 3,
    weeklyBookingLimit: 10,
    allowCancel: true,
    cancelDeadlineHours: 2,
    dailyCancelLimit: 1,
    enablePenalty: true,
    penaltyAmount: 1,
    monthlyNoShowLimit: 3,
    checkInAdvanceMinutes: 30,
    lateCheckInGraceMinutes: 30,
  };

  async getTenantInfo(tenantId: number) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        theme: {
          select: {
            storeName: true,
            logoUrl: true,
          },
        },
      },
    });

    if (!tenant) {
      throw new NotFoundException('店铺不存在');
    }

    const tenantWithThemeLogo = {
      ...tenant,
      theme: tenant.theme
        ? {
            ...tenant.theme,
            logoUrl: tenant.theme.logoUrl || tenant.logo || '',
          }
        : tenant.logo
          ? {
              storeName: tenant.name,
              logoUrl: tenant.logo,
            }
          : tenant.theme,
    };

    if (!tenant.inviteCode) {
      const { randomBytes } = await import('crypto');
      let code: string;
      let tries = 0;

      do {
        code = randomBytes(4).toString('hex').toUpperCase();
        const existing = await this.prisma.tenant.findFirst({
          where: { inviteCode: code },
        });

        if (!existing) {
          break;
        }

        tries++;
      } while (tries < 10);

      await this.prisma.tenant.update({
        where: { id: tenantId },
        data: { inviteCode: code! },
      });

      return {
        ...tenantWithThemeLogo,
        inviteCode: code!,
      };
    }

    return tenantWithThemeLogo;
  }

  async updateTenantInfo(tenantId: number, data: UpdateTenantInfoDto) {
    return this.prisma.tenant.update({
      where: { id: tenantId },
      data,
    });
  }

  async getConfig(tenantId: number, key: string) {
    const config = await this.prisma.systemConfig.findFirst({
      where: { key: `tenant_${tenantId}_${key}` },
    });

    return config ? JSON.parse(config.value) : null;
  }

  async setConfig(tenantId: number, key: string, value: SystemConfigValue, description?: string) {
    const fullKey = `tenant_${tenantId}_${key}`;

    return this.prisma.systemConfig.upsert({
      where: { key: fullKey },
      create: {
        key: fullKey,
        value: JSON.stringify(value),
        description,
      },
      update: {
        value: JSON.stringify(value),
        description,
      },
    });
  }

  async getBookingRules(tenantId: number) {
    const config = await this.getConfig(tenantId, 'booking_rules');

    return {
      ...this.defaultBookingRules,
      ...(config || {}),
    };
  }

  async updateBookingRules(tenantId: number, rules: UpdateBookingRulesDto) {
    return this.setConfig(
      tenantId,
      'booking_rules',
      {
        ...this.defaultBookingRules,
        ...(rules || {}),
      },
      '预约规则配置',
    );
  }

  async getNotificationSettings(tenantId: number) {
    const config = await this.getConfig(tenantId, 'notification_settings');

    return (
      config || {
        bookingSuccess: true,
        bookingCancel: true,
        courseReminder: true,
        reminderTime: 60,
        cardExpiring: true,
        cardExpiringDays: 7,
        lowBalance: true,
        lowBalanceThreshold: 3,
        promotion: false,
        newCourse: true,
      }
    );
  }

  async updateNotificationSettings(tenantId: number, settings: UpdateNotificationSettingsDto) {
    return this.setConfig(tenantId, 'notification_settings', settings, '通知设置');
  }

  async getBusinessHours(tenantId: number) {
    const config = await this.getConfig(tenantId, 'business_hours');

    return (
      config || {
        enabled: true,
        days: [
          { dayOfWeek: 0, enabled: false, openTime: '09:00', closeTime: '21:00' },
          { dayOfWeek: 1, enabled: true, openTime: '09:00', closeTime: '21:00' },
          { dayOfWeek: 2, enabled: true, openTime: '09:00', closeTime: '21:00' },
          { dayOfWeek: 3, enabled: true, openTime: '09:00', closeTime: '21:00' },
          { dayOfWeek: 4, enabled: true, openTime: '09:00', closeTime: '21:00' },
          { dayOfWeek: 5, enabled: true, openTime: '09:00', closeTime: '21:00' },
          { dayOfWeek: 6, enabled: true, openTime: '10:00', closeTime: '18:00' },
        ],
      }
    );
  }

  async updateBusinessHours(tenantId: number, hours: UpdateBusinessHoursDto) {
    return this.setConfig(tenantId, 'business_hours', hours, '营业时间设置');
  }

  async getAllSettings(tenantId: number) {
    const [tenant, bookingRules, notificationSettings, businessHours] = await Promise.all([
      this.getTenantInfo(tenantId),
      this.getBookingRules(tenantId),
      this.getNotificationSettings(tenantId),
      this.getBusinessHours(tenantId),
    ]);

    return {
      tenant,
      bookingRules,
      notificationSettings,
      businessHours,
    };
  }
}
