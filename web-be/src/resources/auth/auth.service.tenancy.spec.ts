import { BadRequestException } from '@nestjs/common';
import { describe, it, expect, jest } from 'bun:test';
import { AuthService } from './auth.service.js';
import { User } from '../users/entities/user.entity.js';

describe('AuthService tenancy context', () => {
  const buildService = () => {
    const usersService = {
      findOne: jest.fn(),
      hasRole: jest.fn(),
      isSuperadmin: jest.fn(),
    };
    const jwtService = {
      sign: jest.fn().mockReturnValue('token'),
      verify: jest.fn(),
      decode: jest.fn().mockReturnValue({ exp: Math.floor(Date.now() / 1000) + 3600 }),
    };
    const configService = {
      get: jest.fn().mockReturnValue({
        secret: 'secret',
        refreshSecret: 'refresh',
        expiresIn: '1h',
        refreshExpiresIn: '7d',
      }),
    };
    const googleOauthService = {};
    const redisService = {
      isAvailable: jest.fn().mockReturnValue(false),
      set: jest.fn(),
      getDel: jest.fn(),
    };
    const tenantRepository = {
      findOne: jest.fn(),
      find: jest.fn(),
    };
    const userTenantRepository = {
      findOne: jest.fn(),
      find: jest.fn(),
      save: jest.fn(),
      create: jest.fn().mockImplementation((v) => v),
    };
    const userRoleRepository = {
      count: jest.fn().mockResolvedValue(0),
    };
    const authSessionRepository = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation((value) => value),
      save: jest.fn().mockImplementation(async (value) => value),
    };
    const emailService = {};

    const service = new AuthService(
      usersService as any,
      jwtService as any,
      configService as any,
      googleOauthService as any,
      redisService as any,
      tenantRepository as any,
      userTenantRepository as any,
      userRoleRepository as any,
      authSessionRepository as any,
      emailService as any,
    );

    return {
      service,
      usersService,
      tenantRepository,
      userTenantRepository,
      userRoleRepository,
    };
  };

  const scopedUser = (id: string, roleCode: string | null) =>
    ({
      id,
      userRoles: roleCode
        ? [
            {
              id: 1,
              createdAt: new Date('2026-01-01T00:00:00.000Z'),
              role: { code: roleCode },
              userRoleScopes: [],
            },
          ]
        : [],
    }) as unknown as User;

  it('rejects non-superadmin when setting tenant outside membership', async () => {
    const { service, usersService, userTenantRepository } = buildService();
    const user = { id: 'u-1', roles: [{ code: 'admin' }] } as User;
    usersService.findOne.mockResolvedValue(user);
    usersService.isSuperadmin.mockResolvedValue(false);
    usersService.hasRole.mockReturnValue(false);
    userTenantRepository.findOne.mockResolvedValue(null);

    await expect(
      service.setActiveTenant(user, 'tenant-unauthorized'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('allows superadmin to set any valid tenant', async () => {
    const { service, usersService, tenantRepository } = buildService();
    const user = { id: 'u-1', roles: [{ code: 'superadmin' }] } as User;
    usersService.findOne.mockResolvedValue(scopedUser('u-1', 'superadmin'));
    usersService.isSuperadmin.mockResolvedValue(true);
    usersService.hasRole.mockImplementation(
      (_u: User, roleCode: string) => roleCode === 'superadmin',
    );
    tenantRepository.findOne.mockResolvedValue({ id: 'tenant-1', code: 't1' });

    const result = await service.setActiveTenant(user, 'tenant-1');

    expect(result.activeTenantId).toBe('tenant-1');
  });

  it('rejects login when a non-superadmin has no tenant membership', async () => {
    const { service, usersService, userTenantRepository } = buildService();
    const user = { id: 'u-2', roles: [{ code: 'operator' }] } as User;
    usersService.isSuperadmin.mockResolvedValue(false);
    userTenantRepository.find.mockResolvedValue([]);

    await expect(service.login(user)).rejects.toThrow(
      "We can't sign in to your account",
    );
  });

  it('rejects login when the resolved tenant is missing', async () => {
    const { service, usersService, tenantRepository, userTenantRepository } =
      buildService();
    const user = { id: 'u-2', roles: [{ code: 'operator' }] } as User;
    usersService.isSuperadmin.mockResolvedValue(false);
    userTenantRepository.find.mockResolvedValue([{ tenantId: 'tenant-missing' }]);
    tenantRepository.findOne.mockResolvedValue(null);

    await expect(service.login(user)).rejects.toThrow(
      "We can't sign in to your account",
    );
  });

  it('opens the first membership that already has a role', async () => {
    const {
      service,
      usersService,
      tenantRepository,
      userTenantRepository,
      userRoleRepository,
    } = buildService();
    const user = { id: 'u-3' } as User;
    usersService.isSuperadmin.mockResolvedValue(false);
    userTenantRepository.find.mockResolvedValue([
      { tenantId: 'tenant-empty' },
      { tenantId: 'tenant-ready' },
    ]);
    userTenantRepository.findOne.mockResolvedValue({
      userId: 'u-3',
      tenantId: 'tenant-ready',
    });
    tenantRepository.findOne.mockImplementation(
      async ({ where }: { where: { id: string } }) => ({
        id: where.id,
        deletedAt: null,
      }),
    );
    userRoleRepository.count.mockImplementation(
      async ({ where }: { where: { tenantId: string } }) =>
        where.tenantId === 'tenant-ready' ? 1 : 0,
    );
    usersService.findOne.mockResolvedValue(scopedUser('u-3', 'operator'));

    const result = await service.login(user);

    expect(result.activeTenantId).toBe('tenant-ready');
    expect(result.activeRoleCode).toBe('operator');
  });

  it('keeps the first membership when that tenant already has a role', async () => {
    const {
      service,
      usersService,
      tenantRepository,
      userTenantRepository,
      userRoleRepository,
    } = buildService();
    const user = { id: 'u-4' } as User;
    usersService.isSuperadmin.mockResolvedValue(false);
    userTenantRepository.find.mockResolvedValue([
      { tenantId: 'tenant-first' },
      { tenantId: 'tenant-second' },
    ]);
    userTenantRepository.findOne.mockResolvedValue({
      userId: 'u-4',
      tenantId: 'tenant-first',
    });
    tenantRepository.findOne.mockImplementation(
      async ({ where }: { where: { id: string } }) => ({
        id: where.id,
        deletedAt: null,
      }),
    );
    userRoleRepository.count.mockResolvedValue(1);
    usersService.findOne.mockResolvedValue(scopedUser('u-4', 'admin'));

    const result = await service.login(user);

    expect(result.activeTenantId).toBe('tenant-first');
    expect(result.activeRoleCode).toBe('admin');
  });

  it('keeps the earliest membership when no membership has a role', async () => {
    const {
      service,
      usersService,
      tenantRepository,
      userTenantRepository,
      userRoleRepository,
    } = buildService();
    const user = { id: 'u-5' } as User;
    usersService.isSuperadmin.mockResolvedValue(false);
    userTenantRepository.find.mockResolvedValue([
      { tenantId: 'tenant-empty' },
      { tenantId: 'tenant-also-empty' },
    ]);
    userTenantRepository.findOne.mockResolvedValue({
      userId: 'u-5',
      tenantId: 'tenant-empty',
    });
    tenantRepository.findOne.mockImplementation(
      async ({ where }: { where: { id: string } }) => ({
        id: where.id,
        deletedAt: null,
      }),
    );
    userRoleRepository.count.mockResolvedValue(0);
    usersService.findOne.mockResolvedValue(scopedUser('u-5', null));

    const result = await service.login(user);

    expect(result.activeTenantId).toBe('tenant-empty');
    expect(result.activeRoleCode).toBeNull();
  });

  it('rejects switching to a membership that has no role', async () => {
    const {
      service,
      usersService,
      tenantRepository,
      userTenantRepository,
      userRoleRepository,
    } = buildService();
    const user = { id: 'u-6' } as User;
    usersService.findOne.mockResolvedValue(user);
    usersService.isSuperadmin.mockResolvedValue(false);
    tenantRepository.findOne.mockResolvedValue({
      id: 'tenant-empty',
      deletedAt: null,
    });
    userTenantRepository.findOne.mockResolvedValue({
      userId: 'u-6',
      tenantId: 'tenant-empty',
    });
    userRoleRepository.count.mockResolvedValue(0);

    await expect(service.setActiveTenant(user, 'tenant-empty')).rejects.toThrow(
      'This tenant has no role for your account.',
    );
  });

  it('lists only memberships that already have a role', async () => {
    const {
      service,
      usersService,
      tenantRepository,
      userTenantRepository,
      userRoleRepository,
    } = buildService();
    const user = { id: 'u-7' } as User;
    usersService.isSuperadmin.mockResolvedValue(false);
    userTenantRepository.find.mockResolvedValue([
      { tenantId: 'tenant-empty' },
      { tenantId: 'tenant-ready' },
    ]);
    tenantRepository.findOne.mockImplementation(
      async ({ where }: { where: { id: string } }) => ({
        id: where.id,
        deletedAt: null,
      }),
    );
    userRoleRepository.count.mockImplementation(
      async ({ where }: { where: { tenantId: string } }) =>
        where.tenantId === 'tenant-ready' ? 1 : 0,
    );
    tenantRepository.find.mockResolvedValue([
      { id: 'tenant-ready', name: 'Ready' },
    ]);

    const tenants = await service.findAccessibleTenants(user);

    expect<unknown>(tenants).toEqual([{ id: 'tenant-ready', name: 'Ready' }]);
    expect(tenantRepository.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: expect.anything(),
        }),
      }),
    );
  });
});
