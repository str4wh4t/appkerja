import { registerAs } from '@nestjs/config';

/** Path HTTP untuk endpoint GraphQL (mis. `/graphql` atau `/api/v1/graphql`). */
export function normalizeGraphqlPath(raw: string | undefined): string {
  const trimmed = (raw ?? '/graphql').trim();
  const path = trimmed === '' ? '/graphql' : trimmed;
  return path.startsWith('/') ? path : `/${path}`;
}

export default registerAs('app', () => ({
  nodeEnv: process.env.NODE_ENV || 'development',
  appName: process.env.APP_NAME || 'BlackPearl',
  port: parseInt(process.env.PORT || '3000', 10),
  graphqlPath: normalizeGraphqlPath(process.env.GRAPHQL_PATH),
  // Default password untuk user baru
  userPasswordDefault: process.env.USER_PASSWORD_DEFAULT || 'ChangeMe123!',
  defaultTenantCode: process.env.DEFAULT_TENANT_CODE || 'default',
  email: {
    smtpHost: process.env.SMTP_HOST || 'localhost',
    smtpPort: parseInt(process.env.SMTP_PORT || '1025', 10),
    smtpSecure: process.env.SMTP_SECURE === 'true',
    smtpUser: process.env.SMTP_USER || '',
    smtpPassword: process.env.SMTP_PASSWORD || '',
    from: process.env.EMAIL_FROM || 'no-reply@localhost',
    frontendUrl: (process.env.FRONTEND_URL || 'http://localhost:4000').replace(/\/$/, ''),
    tokenTtlMinutes: parseInt(process.env.EMAIL_ACTION_TOKEN_TTL_MINUTES || '60', 10),
  },
  // JWT Configuration
  jwt: {
    secret: process.env.JWT_SECRET || 'your-secret-key-change-in-production',
    expiresIn: process.env.JWT_EXPIRES_IN || '15m', // Access token: pendek untuk security
    refreshSecret:
      process.env.JWT_REFRESH_SECRET ||
      'your-refresh-secret-key-change-in-production',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d', // Refresh token: panjang untuk UX
  },
  // Google OAuth2 Configuration
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    nativeClientIds: process.env.GOOGLE_NATIVE_CLIENT_IDS || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    redirectUri:
      process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/auth/google/callback',
    stateSecret:
      process.env.GOOGLE_STATE_SECRET ||
      process.env.JWT_SECRET ||
      'google-state-secret',
    stateExpiresIn: process.env.GOOGLE_STATE_EXPIRES_IN || '10m',
    loginCodeExpiresInMs: parseInt(
      process.env.GOOGLE_LOGIN_CODE_EXPIRES_IN_MS || '60000',
      10,
    ),
  },
  // Redis (cache permission/session; antrian BullMQ memakai koneksi yang sama)
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    keyPrefix:
      process.env.REDIS_KEY_PREFIX ||
      `${(process.env.APP_SLUG || 'blackpearl').trim() || 'blackpearl'}:`,
    cacheTtl: parseInt(process.env.REDIS_CACHE_TTL_MS || '300000', 10), // 5 min default
  },
}));
