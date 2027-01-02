import { afterAll, beforeAll, describe, expect, it, mock } from 'bun:test';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard, SsoOnboardingGuard } from './guards/index.js';

describe('POST /auth/google/native', () => {
  let app: NestFastifyApplication;
  const session = {
    access_token: 'app-access-token',
    refresh_token: 'app-refresh-token',
    token_type: 'Bearer',
    expires_in: '15m',
    token_purpose: 'google_onboarding',
    activeRoleCode: 'guest',
    activeTenantId: 'default-tenant',
    activeUnitId: null,
    sessionId: 'session-id',
  };
  const publicUser = {
    id: 'user-id',
    username: 'test',
    email: 'account@gmail.com',
    fullname: 'Test User',
    firstName: 'Test',
    lastName: 'User',
    phone: null,
  };
  const loginWithNativeGoogle = mock(
    async (_token: string, _meta: unknown) => ({
      ...session,
      user: {
        ...publicUser,
        password: 'never expose this',
        userRoles: [{ id: 1 }],
      },
    }),
  );
  const exchangeGoogleLoginCode = mock(async (_code: string) => session);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 2 }])],
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: { loginWithNativeGoogle, exchangeGoogleLoginCode },
        },
        { provide: ConfigService, useValue: {} },
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: APP_GUARD, useClass: SsoOnboardingGuard },
      ],
    }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter(),
    );
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => app?.close());

  function post(
    payload: object,
    remoteAddress: string,
    forwardedFor?: string,
    url = '/auth/google/native',
  ) {
    return app
      .getHttpAdapter()
      .getInstance()
      .inject({
        method: 'POST',
        url,
        headers: { 'x-forwarded-for': forwardedFor ?? remoteAddress },
        payload,
        remoteAddress,
      });
  }

  it('accepts a public JSON POST and emits only the session and safe profile fields', async () => {
    const answer = await post({ idToken: 'aaa.bbb.ccc' }, '203.0.113.1');
    expect(answer.statusCode).toBe(200);
    expect(answer.headers['cache-control']).toBe('no-store');
    expect<unknown>(answer.json()).toEqual({ ...session, user: publicUser });
    expect(loginWithNativeGoogle).toHaveBeenLastCalledWith(
      'aaa.bbb.ccc',
      expect.objectContaining({
        deviceType: 'mobile',
        ipAddress: '203.0.113.1',
      }),
    );
  });

  it('rejects missing, non-string, malformed, oversized and extra body fields before login', async () => {
    loginWithNativeGoogle.mockClear();
    const bodies = [
      {},
      [],
      { idToken: 123 },
      { idToken: '' },
      { idToken: 'not an ID token' },
      { idToken: 'a.b.c\n' },
      { idToken: `a.b.${'c'.repeat(8192)}` },
      { idToken: 'a.b.c', tenantId: 'other-tenant' },
    ];
    for (const [i, body] of bodies.entries()) {
      expect((await post(body, `203.0.113.${10 + i}`)).statusCode).toBe(400);
    }
    expect(loginWithNativeGoogle).not.toHaveBeenCalled();
  });

  it('rate limits the socket IP even with different forwarding headers, without changing exchange', async () => {
    loginWithNativeGoogle.mockClear();
    const ip = '203.0.113.50';
    for (let i = 1; i <= 3; i++) {
      const answer = await post({ idToken: 'a.b.c' }, ip, `198.51.100.${i}`);
      expect(answer.statusCode).toBe(i < 3 ? 200 : 429);
    }
    expect(loginWithNativeGoogle).toHaveBeenCalledTimes(2);
    const web = await post(
      { code: 'browser-code' },
      ip,
      undefined,
      '/auth/google/exchange-code',
    );
    expect(web.statusCode).toBe(201);
    expect<unknown>(web.json()).toEqual(session);
    expect(exchangeGoogleLoginCode).toHaveBeenCalledWith('browser-code');
  });
});
