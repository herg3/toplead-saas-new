/**
 * 文件路径: src/common/services/wechat-security.service.ts
 * 功能: 微信安全检测服务
 */

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../redis/redis.service';

export type WechatSecurityDecision = 'PASS' | 'REVIEW' | 'REJECT';

export interface WechatSecurityCheckResult {
  decision: WechatSecurityDecision;
  provider: 'WECHAT' | 'LOCAL';
  reason?: string;
  raw?: unknown;
}

@Injectable()
export class WechatSecurityService {
  private readonly logger = new Logger(WechatSecurityService.name);
  private accessToken?: { value: string; expiresAt: number };

  constructor(
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
  ) {}

  /**
   * 检查文本内容安全
   * @param content 待检查的文本内容
   * @returns 是否通过安全检查
   */
  async checkTextSecurity(content: string): Promise<boolean> {
    return (await this.checkText(content)).decision === 'PASS';
  }

  /**
   * 检查图片内容安全
   * @param imageUrl 图片URL
   * @returns 是否通过安全检查
   */
  async checkImageSecurity(imageUrl: string): Promise<boolean> {
    return (await this.checkMedia(imageUrl)).decision === 'PASS';
  }

  async checkText(content: string): Promise<WechatSecurityCheckResult> {
    const text = String(content || '').trim();
    if (!text) {
      return { decision: 'PASS', provider: 'LOCAL', reason: 'EMPTY_TEXT' };
    }

    const localReject = this.localTextReject(text);
    if (localReject) {
      return localReject;
    }

    if (!this.hasWechatCredentials()) {
      return { decision: 'REVIEW', provider: 'LOCAL', reason: 'WECHAT_CREDENTIALS_MISSING' };
    }

    try {
      const accessToken = await this.getAccessToken();
      const response = await fetch(`https://api.weixin.qq.com/wxa/msg_sec_check?access_token=${accessToken}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: text,
          version: 2,
          scene: 3,
        }),
      });
      const result = await response.json();
      return this.mapWechatResult(result);
    } catch (error: any) {
      this.logger.warn(`微信文本安全检查失败，转人工审核: ${error.message}`);
      return { decision: 'REVIEW', provider: 'WECHAT', reason: 'WECHAT_TEXT_CHECK_FAILED' };
    }
  }

  async checkMedia(mediaUrl: string): Promise<WechatSecurityCheckResult> {
    const url = String(mediaUrl || '').trim();
    if (!url) {
      return { decision: 'PASS', provider: 'LOCAL', reason: 'EMPTY_MEDIA' };
    }

    if (!/^https?:\/\//i.test(url)) {
      return { decision: 'REVIEW', provider: 'LOCAL', reason: 'MEDIA_URL_NOT_PUBLIC' };
    }

    if (!this.hasWechatCredentials()) {
      return { decision: 'REVIEW', provider: 'LOCAL', reason: 'WECHAT_CREDENTIALS_MISSING' };
    }

    try {
      const accessToken = await this.getAccessToken();
      const response = await fetch(`https://api.weixin.qq.com/wxa/media_check_async?access_token=${accessToken}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          media_url: url,
          media_type: 2,
          version: 2,
          scene: 3,
        }),
      });
      const result = await response.json();
      return this.mapWechatResult(result);
    } catch (error: any) {
      this.logger.warn(`微信媒体安全检查失败，转人工审核: ${error.message}`);
      return { decision: 'REVIEW', provider: 'WECHAT', reason: 'WECHAT_MEDIA_CHECK_FAILED' };
    }
  }

  private mapWechatResult(result: any): WechatSecurityCheckResult {
    if (result?.errcode && result.errcode !== 0) {
      return { decision: 'REVIEW', provider: 'WECHAT', reason: `WECHAT_ERR_${result.errcode}`, raw: result };
    }

    const suggest = result?.result?.suggest;
    if (suggest === 'pass') {
      return { decision: 'PASS', provider: 'WECHAT', raw: result };
    }
    if (suggest === 'risky') {
      return { decision: 'REJECT', provider: 'WECHAT', reason: 'WECHAT_RISKY', raw: result };
    }

    return { decision: 'REVIEW', provider: 'WECHAT', reason: 'WECHAT_REVIEW', raw: result };
  }

  private localTextReject(content: string): WechatSecurityCheckResult | null {
    const sensitiveWords = ['违规', '违法'];
    const hit = sensitiveWords.find((word) => content.includes(word));
    if (!hit) return null;

    this.logger.warn(`本地文本安全检查未通过: ${content.substring(0, 50)}...`);
    return { decision: 'REJECT', provider: 'LOCAL', reason: `LOCAL_WORD_${hit}` };
  }

  private async getAccessToken(): Promise<string> {
    const now = Date.now();
    if (this.accessToken && this.accessToken.expiresAt > now + 60_000) {
      return this.accessToken.value;
    }

    const appid = this.configService.get<string>('WECHAT_APPID');
    const secret = this.configService.get<string>('WECHAT_SECRET');
    const redisKey = `wechat:access-token:${appid}`;
    const cached = appid ? await this.redisService.get(redisKey) : null;
    if (cached) {
      this.accessToken = {
        value: cached,
        expiresAt: now + 60_000,
      };
      return cached;
    }

    const response = await fetch(
      `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${appid}&secret=${secret}`,
    );
    const result = await response.json();
    if (!result.access_token) {
      throw new Error(`获取微信 access_token 失败: ${JSON.stringify(result)}`);
    }

    const ttlSeconds = Math.max(Number(result.expires_in || 7200) - 300, 60);
    this.accessToken = {
      value: result.access_token,
      expiresAt: now + ttlSeconds * 1000,
    };
    if (appid) {
      await this.redisService.set(redisKey, result.access_token, { ttlSeconds });
    }
    return this.accessToken.value;
  }

  private hasWechatCredentials(): boolean {
    const appid = this.configService.get<string>('WECHAT_APPID');
    const secret = this.configService.get<string>('WECHAT_SECRET');
    return Boolean(
      appid &&
        secret &&
        appid !== 'your-wechat-appid' &&
        secret !== 'your-wechat-secret',
    );
  }
}
