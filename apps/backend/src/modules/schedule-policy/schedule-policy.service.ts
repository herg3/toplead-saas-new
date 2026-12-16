import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';

type BusinessHourConfig = {
  enabled?: boolean;
  days?: Array<{
    dayOfWeek: number;
    enabled?: boolean;
    openTime?: string;
    closeTime?: string;
  }>;
};

@Injectable()
export class SchedulePolicyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
  ) {}

  async assertScheduleAllowed(
    tenantId: number,
    coachId: number,
    startTime: Date,
    endTime: Date,
  ) {
    this.assertValidRange(startTime, endTime);
    await this.assertWithinBusinessHours(tenantId, startTime, endTime);
    await this.assertWithinCoachAvailability(coachId, startTime, endTime);
  }

  private async assertWithinBusinessHours(
    tenantId: number,
    startTime: Date,
    endTime: Date,
  ) {
    const businessHours = (await this.settingsService.getBusinessHours(
      tenantId,
    )) as BusinessHourConfig;

    if (!businessHours?.enabled) {
      return;
    }

    const currentDay = businessHours.days?.find(
      (item) => Number(item.dayOfWeek) === startTime.getDay(),
    );

    if (!currentDay?.enabled) {
      throw new BadRequestException('当前时段不在门店营业时间内');
    }

    if (
      !this.isRangeWithinClockWindow(
        startTime,
        endTime,
        currentDay.openTime || '00:00',
        currentDay.closeTime || '23:59',
      )
    ) {
      throw new BadRequestException('当前时段不在门店营业时间内');
    }
  }

  private async assertWithinCoachAvailability(
    coachId: number,
    startTime: Date,
    endTime: Date,
  ) {
    const settings = await this.prisma.coachScheduleSetting.findMany({
      where: { coachId },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });

    if (!settings.length) {
      return;
    }

    const daySettings = settings.filter(
      (item) => item.dayOfWeek === startTime.getDay() && item.isAvailable,
    );

    if (!daySettings.length) {
      throw new BadRequestException('当前时段不在教练可排班时间内');
    }

    const matched = daySettings.some((item) =>
      this.isRangeWithinClockWindow(
        startTime,
        endTime,
        item.startTime,
        item.endTime,
      ),
    );

    if (!matched) {
      throw new BadRequestException('当前时段不在教练可排班时间内');
    }
  }

  private assertValidRange(startTime: Date, endTime: Date) {
    if (
      Number.isNaN(startTime.getTime()) ||
      Number.isNaN(endTime.getTime())
    ) {
      throw new BadRequestException('排课时间格式不正确');
    }

    if (endTime <= startTime) {
      throw new BadRequestException('结束时间必须晚于开始时间');
    }

    if (!this.isSameDate(startTime, endTime)) {
      throw new BadRequestException('当前版本暂不支持跨天排课');
    }
  }

  private isRangeWithinClockWindow(
    startTime: Date,
    endTime: Date,
    windowStart: string,
    windowEnd: string,
  ) {
    const startMinutes = this.toClockMinutes(startTime);
    const endMinutes = this.toClockMinutes(endTime);
    const windowStartMinutes = this.toClockMinutes(windowStart);
    const windowEndMinutes = this.toClockMinutes(windowEnd);

    return (
      startMinutes >= windowStartMinutes && endMinutes <= windowEndMinutes
    );
  }

  private toClockMinutes(value: Date | string) {
    if (value instanceof Date) {
      return value.getHours() * 60 + value.getMinutes();
    }

    const [hour, minute] = String(value)
      .split(':')
      .map((item) => Number(item));
    return (hour || 0) * 60 + (minute || 0);
  }

  private isSameDate(left: Date, right: Date) {
    return (
      left.getFullYear() === right.getFullYear() &&
      left.getMonth() === right.getMonth() &&
      left.getDate() === right.getDate()
    );
  }
}
