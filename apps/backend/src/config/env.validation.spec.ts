import { validateEnv } from './env.validation';

const baseEnv = {
  DATABASE_URL: 'file:./dev.db',
  JWT_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
};

describe('validateEnv', () => {
  it('rejects missing required variables', () => {
    expect(() => validateEnv({ ...baseEnv, JWT_SECRET: '' })).toThrow(
      'Missing required environment variable: JWT_SECRET',
    );
  });

  it('rejects weak or default secrets', () => {
    expect(() =>
      validateEnv({ ...baseEnv, JWT_SECRET: 'dongjing-secret-key' }),
    ).toThrow('JWT_SECRET uses an insecure default value.');

    expect(() =>
      validateEnv({ ...baseEnv, JWT_SECRET: 'changeme'.repeat(5) }),
    ).not.toThrow();

    expect(() =>
      validateEnv({ ...baseEnv, JWT_SECRET: 'replace_with_random_32_plus_character_secret' }),
    ).toThrow('JWT_SECRET uses an insecure default value.');
  });

  it('requires explicit CORS and WeChat config in production', () => {
    expect(() =>
      validateEnv({
        ...baseEnv,
        NODE_ENV: 'production',
        CORS_ORIGIN: '*',
        WECHAT_APPID: 'wx123',
        WECHAT_SECRET: 'wechat-secret',
      }),
    ).toThrow('CORS_ORIGIN must be an explicit origin list in production.');

    expect(() =>
      validateEnv({
        ...baseEnv,
        NODE_ENV: 'production',
        CORS_ORIGIN: 'https://example.com',
        WECHAT_APPID: 'your-appid',
        WECHAT_SECRET: 'wechat-secret',
      }),
    ).toThrow('WECHAT_APPID must be configured in production.');

    expect(() =>
      validateEnv({
        ...baseEnv,
        NODE_ENV: 'production',
        CORS_ORIGIN: 'https://example.com',
        WECHAT_APPID: 'wx-real-appid',
        WECHAT_SECRET: 'replace_with_real_wechat_secret',
      }),
    ).toThrow('WECHAT_SECRET must be configured in production.');

    expect(() =>
      validateEnv({
        ...baseEnv,
        NODE_ENV: 'production',
        CORS_ORIGIN: 'https://example.com',
        WECHAT_APPID: 'wx-real-appid',
        WECHAT_SECRET: 'real-wechat-secret',
        UPLOAD_LOCAL_PRODUCTION_ACK: 'true',
        UPLOAD_PUBLIC_ACCESS: 'true',
      }),
    ).toThrow('UPLOAD_PUBLIC_ACCESS must not be enabled in production.');
  });

  it('requires an explicit local upload acknowledgement in production', () => {
    expect(() =>
      validateEnv({
        ...baseEnv,
        NODE_ENV: 'production',
        CORS_ORIGIN: 'https://example.com',
        WECHAT_APPID: 'wx-real-appid',
        WECHAT_SECRET: 'real-wechat-secret',
        UPLOAD_STORAGE_DRIVER: 'local',
      }),
    ).toThrow('UPLOAD_LOCAL_PRODUCTION_ACK must be true when using local upload storage in production.');

    expect(() =>
      validateEnv({
        ...baseEnv,
        NODE_ENV: 'production',
        CORS_ORIGIN: 'https://example.com',
        WECHAT_APPID: 'wx-real-appid',
        WECHAT_SECRET: 'real-wechat-secret',
        UPLOAD_STORAGE_DRIVER: 'object',
      }),
    ).not.toThrow();
  });

  it('accepts complete production configuration', () => {
    expect(() =>
      validateEnv({
        ...baseEnv,
        NODE_ENV: 'production',
        CORS_ORIGIN: 'https://owner.example.com,https://platform.example.com',
        WECHAT_APPID: 'wx-real-appid',
        WECHAT_SECRET: 'real-wechat-secret',
        UPLOAD_LOCAL_PRODUCTION_ACK: 'true',
      }),
    ).not.toThrow();
  });

  it('validates redis config only when redis is enabled', () => {
    expect(() =>
      validateEnv({
        ...baseEnv,
        REDIS_ENABLED: 'true',
        REDIS_HOST: '',
      }),
    ).toThrow('REDIS_HOST must be configured when REDIS_ENABLED=true.');

    expect(() =>
      validateEnv({
        ...baseEnv,
        REDIS_ENABLED: 'true',
        REDIS_HOST: '127.0.0.1',
        REDIS_PORT: 'abc',
      }),
    ).toThrow('REDIS_PORT must be an integer.');

    expect(() =>
      validateEnv({
        ...baseEnv,
        REDIS_ENABLED: 'true',
        REDIS_HOST: '127.0.0.1',
        REDIS_PORT: '6379',
        REDIS_DB: '-1',
      }),
    ).toThrow('REDIS_DB must be 0 or greater.');

    expect(() =>
      validateEnv({
        ...baseEnv,
        REDIS_ENABLED: 'true',
        REDIS_HOST: '127.0.0.1',
        REDIS_PORT: '6379',
        REDIS_DB: '0',
        REDIS_CONNECT_TIMEOUT_MS: '3000',
      }),
    ).not.toThrow();
  });
});
