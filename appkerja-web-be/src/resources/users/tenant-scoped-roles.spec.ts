import { describe, expect, it } from 'bun:test';
import { UsersService } from './users.service.js';
import { User } from './entities/user.entity.js';

function serviceWith(repos: {
  userRoleRepository: { find: Function; findOne: Function };
  roleRepository: { findOne: Function };
  rolePermissionRepository: { find: Function };
  tenantRepository: { find: Function };
  userTenantRepository: { find: Function };
}) {
  const service = Object.create(UsersService.prototype) as UsersService;
  Object.assign(service, repos);
  return service;
}

describe('attachTenantScopedRoles', () => {
  it('loads permissions only for the active tenant and keeps superadmin from another row', async () => {
    const user = { id: 'user-1' } as User;
    const guest = { id: 2, code: 'guest' };
    const superadmin = { id: 1, code: 'superadmin' };
    const readUsers = { id: 10, code: 'users.read' };
    const service = serviceWith({
      roleRepository: {
        findOne: async () => superadmin,
      },
      userRoleRepository: {
        find: async () => [
          {
            roleId: guest.id,
            role: guest,
            userRoleScopes: [],
          },
        ],
        findOne: async () => ({
          roleId: superadmin.id,
          role: superadmin,
          userRoleScopes: [],
        }),
      },
      rolePermissionRepository: {
        find: async ({ where }: { where: { tenantId: string } }) => {
          expect(where.tenantId).toBe('tenant-b');
          return [{ roleId: guest.id, permission: readUsers }];
        },
      },
      tenantRepository: {
        find: async () => [{ id: 'tenant-a' }, { id: 'tenant-b' }],
      },
      userTenantRepository: {
        find: async () => [],
      },
    });

    const scoped = await service.attachTenantScopedRoles(user, 'tenant-b');
    expect(scoped.roles?.map((role) => role.code)).toEqual(['guest', 'superadmin']);
    expect(scoped.roles?.find((role) => role.code === 'guest')?.permissions?.map((p) => p.code)).toEqual([
      'users.read',
    ]);
    expect(scoped.roles?.find((role) => role.code === 'superadmin')?.permissions).toEqual([]);
    expect(scoped.tenants?.map((tenant) => tenant.id)).toEqual(['tenant-a', 'tenant-b']);
  });

  it('clears roles when no tenant is active', async () => {
    const service = serviceWith({
      roleRepository: { findOne: async () => null },
      userRoleRepository: { find: async () => [], findOne: async () => null },
      rolePermissionRepository: { find: async () => [] },
      tenantRepository: { find: async () => [] },
      userTenantRepository: { find: async () => [] },
    });
    const user = { id: 'user-1', roles: [{ code: 'admin' } as any] } as User;
    const scoped = await service.attachTenantScopedRoles(user, null);
    expect(scoped.roles).toEqual([]);
    expect(scoped.tenants).toEqual([]);
  });
});
