import { Injectable } from '@nestjs/common';
import { RedisService } from './redis.service';

@Injectable()
export class PublicCacheService {
  private readonly ttl = {
    theme: 600,
    courseScheduleList: 120,
    courseScheduleDetail: 120,
    activityList: 120,
    activityDetail: 120,
    agreement: 1800,
  };

  constructor(private readonly redisService: RedisService) {}

  async getThemeConfig<T>(tenantId: number, loader: () => Promise<T>) {
    return this.getOrSetJson(this.getThemeKey(tenantId), this.ttl.theme, loader);
  }

  async invalidateTheme(tenantId: number) {
    return this.redisService.del(this.getThemeKey(tenantId));
  }

  async getCourseScheduleList<T>(
    tenantId: number,
    options: { startDate: string; endDate: string; coachId?: number; limit?: number },
    loader: () => Promise<T>,
  ) {
    const key = [
      this.getCoursePrefix(tenantId),
      'list',
      `start:${this.normalizeSegment(options.startDate)}`,
      `end:${this.normalizeSegment(options.endDate)}`,
      `coach:${options.coachId || 0}`,
      `limit:${options.limit || 0}`,
    ].join(':');
    return this.getOrSetJson(key, this.ttl.courseScheduleList, loader);
  }

  async getCourseScheduleDetail<T>(tenantId: number, scheduleId: number, loader: () => Promise<T>) {
    const key = `${this.getCoursePrefix(tenantId)}:detail:${scheduleId}`;
    return this.getOrSetJson(key, this.ttl.courseScheduleDetail, loader);
  }

  async invalidateCoursePublic(tenantId: number) {
    return this.redisService.deleteByPrefix(`${this.getCoursePrefix(tenantId)}:`);
  }

  async getActivityList<T>(tenantId: number, loader: () => Promise<T>) {
    return this.getOrSetJson(
      `${this.getActivityPrefix(tenantId)}:list`,
      this.ttl.activityList,
      loader,
    );
  }

  async getActivityDetail<T>(tenantId: number, activityId: number, loader: () => Promise<T>) {
    return this.getOrSetJson(
      `${this.getActivityPrefix(tenantId)}:detail:${activityId}`,
      this.ttl.activityDetail,
      loader,
    );
  }

  async invalidateActivityPublic(tenantId: number) {
    return this.redisService.deleteByPrefix(`${this.getActivityPrefix(tenantId)}:`);
  }

  async getAgreement<T>(type: string, loader: () => Promise<T>) {
    return this.getOrSetJson(
      `${this.getAgreementPrefix()}:type:${this.normalizeSegment(type.toUpperCase())}`,
      this.ttl.agreement,
      loader,
    );
  }

  async invalidateAgreement(type: string) {
    return this.redisService.del(
      `${this.getAgreementPrefix()}:type:${this.normalizeSegment(type.toUpperCase())}`,
    );
  }

  private async getOrSetJson<T>(key: string, ttlSeconds: number, loader: () => Promise<T>) {
    const cached = await this.redisService.getJson<T>(key);
    if (cached !== null) {
      return cached;
    }

    const value = await loader();
    await this.redisService.setJson(key, value, { ttlSeconds });
    return value;
  }

  private getThemeKey(tenantId: number) {
    return `public-cache:theme:tenant:${tenantId}`;
  }

  private getCoursePrefix(tenantId: number) {
    return `public-cache:course-schedule:tenant:${tenantId}`;
  }

  private getActivityPrefix(tenantId: number) {
    return `public-cache:activity:tenant:${tenantId}`;
  }

  private getAgreementPrefix() {
    return 'public-cache:agreement';
  }

  private normalizeSegment(value?: string | number | null) {
    if (value === undefined || value === null) {
      return '0';
    }
    const text = String(value).trim();
    return text ? encodeURIComponent(text) : '0';
  }
}
