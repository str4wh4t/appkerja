import { afterEach, describe, expect, it, mock, spyOn } from 'bun:test';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { User } from '../users/entities/user.entity.js';

const profile = {
  sub: 'google-subject',
  email: 'account@gmail.com',
  email_verified: true,
};

function setup({
  created = false,
  onboarding = false,
  verified = true,
  status = 'active',
} = {}) {
  const user = {
    id: 'user-id',
    googleId: profile.sub,
    isEmailVerified: verified,
    completedAt: onboarding ? null : new Date(),
    status: { code: status },
  } as User;
  const usersService = {
    syncFromGoogle: mock(async (_profile: unknown) => ({ user, created })),
    findOne: mock(async () => user),
    ensureRoleAssignment: mock(),
  };
  const google = {
    verifyNativeIdToken: mock(async (_token: string) => profile),
    exchangeCodeForToken: mock(async () => ({
      access_token: 'provider-access-token',
    })),
    getUserInfo: mock(async () => profile),
  };
  const tenantRepository = {
    findOne: mock(async (_query: unknown) => ({ id: 'default-id' })),
  };
  const membershipRepo = {
    findOne: mock(async () => null),
    create: mock((value: unknown) => value),
    save: mock(),
  };
  const emailService = { requestVerification: mock() };
  const service = new AuthService(
    usersService as any,
    {
      verify: () => ({ type: 'google_oauth_state', tenantId: 'default-id' }),
    } as any,
    {
      get: (name: string) =>
        name === 'app.defaultTenantCode' ? 'default-code' : undefined,
    } as any,
    google as any,
    { isAvailable: () => false } as any,
    tenantRepository as any,
    membershipRepo as any,
    {} as any,
    {} as any,
    emailService as any,
  );
  const login = spyOn(service, 'login').mockResolvedValue({
    access_token: 'app-access-token',
    refresh_token: 'app-refresh-token',
    token_type: 'Bearer',
    expires_in: '15m',
    user,
    activeRoleCode: created ? 'guest' : 'admin',
    activeTenantId: created ? 'default-id' : 'existing-tenant-id',
    activeUnitId: null,
    sessionId: 'session-id',
  });
  return {
    service,
    usersService,
    tenantRepository,
    membershipRepo,
    emailService,
    google,
    login,
    user,
  };
}

describe('shared Google login policy', () => {
  afterEach(() => mock.restore());

  it('provisions a new Google account as guest on the default tenant with restricted onboarding', async () => {
    const {
      service,
      usersService,
      tenantRepository,
      membershipRepo,
      login,
      user,
    } = setup({
      created: true,
      onboarding: true,
      status: 'inactive',
    });
    const result = await service.loginWithNativeGoogle('native-token');
    expect(tenantRepository.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ code: 'default-code' }),
      }),
    );
    expect(membershipRepo.save).toHaveBeenCalledWith({
      userId: 'user-id',
      tenantId: 'default-id',
    });
    expect(usersService.ensureRoleAssignment).toHaveBeenCalledWith(
      'user-id',
      'guest',
      'default-id',
    );
    expect(login).toHaveBeenCalledWith(user, {
      activeTenantId: 'default-id',
      purpose: 'google_onboarding',
    });
    expect(result.token_purpose).toBe('google_onboarding');
  });

  it('preserves normal tenant selection for existing accounts in both native and browser flows', async () => {
    const { service, usersService, membershipRepo, login, user } = setup();
    const native = await service.loginWithNativeGoogle('native-token');
    const callback = await service.handleGoogleCallback(
      'browser-code',
      'state',
    );
    const code = await service.createGoogleLoginExchangeCode(
      callback.user,
      callback.sessionTenantId,
    );
    const browser = await service.exchangeGoogleLoginCode(code);
    expect(callback.sessionTenantId).toBeNull();
    expect(native).toEqual(browser);
    expect(native.token_purpose).toBeNull();
    expect(native.activeTenantId).toBe('existing-tenant-id');
    expect(login.mock.calls).toEqual([
      [user, {}],
      [user, {}],
    ]);
    expect(usersService.ensureRoleAssignment).not.toHaveBeenCalled();
    expect(membershipRepo.save).not.toHaveBeenCalled();
  });

  it('does not trust third-party email or mismatched hosted domains for account linking', async () => {
    const { service, google, usersService, emailService, login } = setup({
      verified: false,
    });
    google.verifyNativeIdToken.mockResolvedValue({
      ...profile,
      email: 'account@example.com',
      hd: 'other.example.com',
    } as typeof profile);
    await expect(service.loginWithNativeGoogle('native-token')).rejects.toThrow(
      'Verify your email',
    );
    expect(usersService.syncFromGoogle).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'account@example.com',
        isEmailVerified: false,
      }),
    );
    expect(emailService.requestVerification).toHaveBeenCalledWith('user-id');
    expect(login).not.toHaveBeenCalled();
  });

  it('provisions a new third-party email account once, but issues no token until app verification', async () => {
    const { service, google, usersService, emailService, login, user } = setup({
      created: true,
      onboarding: true,
      verified: false,
      status: 'inactive',
    });
    google.verifyNativeIdToken.mockResolvedValue({
      ...profile,
      email: 'account@example.com',
    });

    await expect(service.loginWithNativeGoogle('native-token')).rejects.toThrow(
      'Verify your email',
    );
    expect(usersService.ensureRoleAssignment).toHaveBeenCalledWith(
      'user-id',
      'guest',
      'default-id',
    );
    expect(emailService.requestVerification).toHaveBeenCalledWith('user-id');
    expect(login).not.toHaveBeenCalled();

    usersService.syncFromGoogle.mockResolvedValueOnce({
      user: { ...user, isEmailVerified: true } as User,
      created: false,
    });
    await expect(
      service.loginWithNativeGoogle('native-token'),
    ).resolves.toMatchObject({
      token_purpose: 'google_onboarding',
    });
    expect(usersService.ensureRoleAssignment).toHaveBeenCalledTimes(1);
  });

  it('does not mint a session for an inactive account that completed onboarding', async () => {
    const { service, login } = setup({ status: 'inactive' });
    await expect(service.loginWithNativeGoogle('native-token')).rejects.toThrow(
      'User account is not active',
    );
    expect(login).not.toHaveBeenCalled();
  });

  it('verifies before resolving a tenant or touching an account', async () => {
    const { service, google, tenantRepository, usersService, login } = setup();
    google.verifyNativeIdToken.mockRejectedValue(new UnauthorizedException());
    await expect(
      service.loginWithNativeGoogle('invalid-token'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(tenantRepository.findOne).not.toHaveBeenCalled();
    expect(usersService.syncFromGoogle).not.toHaveBeenCalled();
    expect(login).not.toHaveBeenCalled();
  });
});
