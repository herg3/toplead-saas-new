import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../../common/redis/redis.service';

interface WechatErrorResponse {
  errcode?: number;
  errmsg?: string;
}

interface Code2SessionResponse extends WechatErrorResponse {
  openid?: string;
  unionid?: string;
  session_key?: string;
}

interface PhoneNumberResponse extends WechatErrorResponse {
  phone_info?: {
    phoneNumber?: string;
    purePhoneNumber?: string;
  };
}

interface AccessTokenResponse extends WechatErrorResponse {
  access_token?: string;
  expires_in?: number;
}

@Injectable()
export class WechatClient {
  private cachedAccessToken?: { value: string; expiresAt: number };

  constructor(
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
  ) {}

  async code2Session(code: string): Promise<{ openid: string; unionid?: string }> {
    const appid = this.configService.getOrThrow<string>('WECHAT_APPID');
    const secret = this.configService.getOrThrow<string>('WECHAT_SECRET');
    const url = new URL('https://api.weixin.qq.com/sns/jscode2session');
    url.searchParams.set('appid', appid);
    url.searchParams.set('secret', secret);
    url.searchParams.set('js_code', code);
    url.searchParams.set('grant_type', 'authorization_code');

    const data = await this.fetchWechatJson<Code2SessionResponse>(url.toString());
    if (!data.openid) {
      throw new BadRequestException('微信登录凭证无效');
    }

    return {
      openid: data.openid,
      unionid: data.unionid,
    };
  }

  async getPhoneNumber(phoneCode: string): Promise<string> {
    const accessToken = await this.getAccessToken();
    const url = `https://api.weixin.qq.com/wxa/business/getuserphonenumber?access_token=${encodeURIComponent(accessToken)}`;
    const data = await this.fetchWechatJson<PhoneNumberResponse>(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: phoneCode }),
    });
    const phone = data.phone_info?.purePhoneNumber || data.phone_info?.phoneNumber;

    if (!phone) {
      throw new BadRequestException('微信手机号授权无效');
    }

    return phone;
  }

  private async getAccessToken(): Promise<string> {
    if (this.cachedAccessToken && this.cachedAccessToken.expiresAt > Date.now()) {
      return this.cachedAccessToken.value;
    }

    const appid = this.configService.getOrThrow<string>('WECHAT_APPID');
    const secret = this.configService.getOrThrow<string>('WECHAT_SECRET');
    const redisKey = `wechat:access-token:${appid}`;
    const cached = await this.redisService.get(redisKey);
    if (cached) {
      this.cachedAccessToken = {
        value: cached,
        expiresAt: Date.now() + 60_000,
      };
      return cached;
    }

    const url = new URL('https://api.weixin.qq.com/cgi-bin/token');
    url.searchParams.set('grant_type', 'client_credential');
    url.searchParams.set('appid', appid);
    url.searchParams.set('secret', secret);

    const data = await this.fetchWechatJson<AccessTokenResponse>(url.toString());
    if (!data.access_token) {
      throw new ServiceUnavailableException('微信 access_token 获取失败');
    }

    const ttlSeconds = Math.max((data.expires_in || 7200) - 300, 60);
    this.cachedAccessToken = {
      value: data.access_token,
      expiresAt: Date.now() + ttlSeconds * 1000,
    };
    await this.redisService.set(redisKey, data.access_token, { ttlSeconds });

    return data.access_token;
  }

  private async fetchWechatJson<T extends WechatErrorResponse>(
    url: string,
    init?: RequestInit,
  ): Promise<T> {
    let response: Response;

    try {
      response = await fetch(url, init);
    } catch (error) {
      throw new ServiceUnavailableException('微信服务暂时不可用');
    }

    if (!response.ok) {
      throw new ServiceUnavailableException('微信服务请求失败');
    }

    const data = (await response.json()) as T;
    if (data.errcode && data.errcode !== 0) {
      throw new BadRequestException(data.errmsg || '微信接口返回错误');
    }

    return data;
  }
}
