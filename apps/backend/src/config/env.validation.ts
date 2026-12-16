const REQUIRED_ENV_KEYS = ['DATABASE_URL', 'JWT_SECRET', 'JWT_REFRESH_SECRET'] as const;

const INSECURE_SECRET_VALUES = new Set([
  'dongjing-secret-key',
  'secret',
  'jwt-secret',
  'changeme',
  'replace_with_random_32_plus_character_secret',
  'replace_with_another_random_32_plus_secret',
]);

function isProduction(env: Record<string, unknown>): boolean {
  return String(env.NODE_ENV || '').toLowerCase() === 'production';
}

function isEnabled(value: unknown): boolean {
  return String(value || '').trim().toLowerCase() === 'true';
}

function parseOptionalInteger(key: string, value: unknown): number | null {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  if (!/^-?\d+$/.test(raw)) {
    throw new Error(`${key} must be an integer.`);
  }
  return Number(raw);
}

function uploadStorageDriver(env: Record<string, unknown>): string {
  return String(env.UPLOAD_STORAGE_DRIVER || 'local').trim().toLowerCase();
}

function assertStrongSecret(key: string, value: string) {
  if (INSECURE_SECRET_VALUES.has(value.toLowerCase()) || value.toLowerCase().startsWith('replace_with')) {
    throw new Error(`${key} uses an insecure default value.`);
  }

  if (value.length < 32) {
    throw new Error(`${key} must be at least 32 characters.`);
  }
}

export function validateEnv(env: Record<string, unknown>) {
  const result = { ...env };

  for (const key of REQUIRED_ENV_KEYS) {
    const value = String(result[key] || '').trim();
    if (!value) {
      throw new Error(`Missing required environment variable: ${key}`);
    }

    if (key.includes('SECRET')) {
      assertStrongSecret(key, value);
    }
  }

  if (isProduction(result)) {
    const corsOrigin = String(result.CORS_ORIGIN || '').trim();
    if (!corsOrigin || corsOrigin === '*') {
      throw new Error('CORS_ORIGIN must be an explicit origin list in production.');
    }

    for (const key of ['WECHAT_APPID', 'WECHAT_SECRET'] as const) {
      const value = String(result[key] || '').trim();
      if (!value || value.startsWith('your-') || value.startsWith('replace_with')) {
        throw new Error(`${key} must be configured in production.`);
      }
    }

    if (isEnabled(result.UPLOAD_PUBLIC_ACCESS)) {
      throw new Error('UPLOAD_PUBLIC_ACCESS must not be enabled in production.');
    }

    if (uploadStorageDriver(result) === 'local' && !isEnabled(result.UPLOAD_LOCAL_PRODUCTION_ACK)) {
      throw new Error('UPLOAD_LOCAL_PRODUCTION_ACK must be true when using local upload storage in production.');
    }
  }

  if (isEnabled(result.REDIS_ENABLED)) {
    const host = String(result.REDIS_HOST || '').trim();
    if (!host) {
      throw new Error('REDIS_HOST must be configured when REDIS_ENABLED=true.');
    }

    const port = parseOptionalInteger('REDIS_PORT', result.REDIS_PORT);
    if (port === null || port < 1 || port > 65535) {
      throw new Error('REDIS_PORT must be a valid TCP port when REDIS_ENABLED=true.');
    }

    const db = parseOptionalInteger('REDIS_DB', result.REDIS_DB);
    if (db !== null && db < 0) {
      throw new Error('REDIS_DB must be 0 or greater.');
    }

    const connectTimeoutMs = parseOptionalInteger('REDIS_CONNECT_TIMEOUT_MS', result.REDIS_CONNECT_TIMEOUT_MS);
    if (connectTimeoutMs !== null && connectTimeoutMs < 100) {
      throw new Error('REDIS_CONNECT_TIMEOUT_MS must be at least 100.');
    }
  }

  return result;
}

export function getRequiredEnv(key: string): string {
  const value = process.env[key]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}
