import { describe, expect, it } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { RolesService } from './roles.service.js';

type StoredPermission = {
  roleId: number;
  permissionId: number;
  tenantId: string;
};

const roles = [
  { id: 1, code: 'superadmin' },
  { id: 2, code: 'admin' },
  { id: 3, code: 'operator' },
];

const permissions = [
  { id: 10, code: 'users.read' },
  { id: 11, code: 'users.update' },
  { id: 12, code: 'roles.read' },
];

const tenants = [
  { id: 'tenant-a', code: 'default' },
  { id: 'tenant-b', code: 'branch' },
];

function inValues(filter: unknown): number[] {
  if (Array.isArray(filter)) {
    return filter as number[];
  }
  if (filter && typeof filter === 'object') {
    const value = (filter as { _value?: unknown; value?: unknown })._value
      ?? (filter as { value?: unknown }).value;
    if (Array.isArray(value)) {
      return value as number[];
    }
  }
  return [];
}

function serviceWith(stored: StoredPermission[], invalidated: number[]) {
  const service = Object.create(RolesService.prototype) as RolesService;
  Object.assign(service, {
    roleRepository: {
      find: async () => roles.filter((role) => role.code !== 'superadmin'),
      findOne: async ({ where }: { where: { id?: number; code?: string } }) =>
        roles.find((role) =>
          where.id != null ? role.id === where.id : role.code === where.code,
        ) ?? null,
    },
    permissionRepository: {
      find: async (options?: { where?: { id?: unknown } }) => {
        if (!options?.where?.id) {
          return permissions;
        }
        const ids = inValues(options.where.id);
        return permissions.filter((permission) => ids.includes(permission.id));
      },
    },
    rolePermissionRepository: {
      find: async ({
        where,
      }: {
        where: { roleId: number; tenantId: string };
      }) =>
        stored
          .filter(
            (row) =>
              row.roleId === where.roleId && row.tenantId === where.tenantId,
          )
          .map((row) => ({
            ...row,
            permission: permissions.find(
              (permission) => permission.id === row.permissionId,
            ),
          })),
      delete: async ({
        roleId,
        tenantId,
      }: {
        roleId: number;
        tenantId: string;
      }) => {
        for (let index = stored.length - 1; index >= 0; index -= 1) {
          if (
            stored[index].roleId === roleId &&
            stored[index].tenantId === tenantId
          ) {
            stored.splice(index, 1);
          }
        }
      },
      create: (row: StoredPermission) => row,
      save: async (row: StoredPermission) => {
        stored.push(row);
        return row;
      },
    },
    tenantRepository: {
      find: async () => tenants.map((tenant) => ({ id: tenant.id })),
      findOne: async ({ where }: { where: { id: string } }) =>
        tenants.find((tenant) => tenant.id === where.id) ?? null,
    },
    usersService: {
      invalidateUserCacheForUsersHavingRole: async (roleId: number) => {
        invalidated.push(roleId);
      },
    },
  });
  return service;
}

describe('role permissions tenant scope', () => {
  it('writes rolesAssignPermissions only for the given tenant', async () => {
    const stored: StoredPermission[] = [
      { roleId: 2, permissionId: 12, tenantId: 'tenant-b' },
    ];
    const invalidated: number[] = [];
    const service = serviceWith(stored, invalidated);

    await service.assignPermissions(2, [10, 11], 'tenant-a');

    expect(
      stored
        .filter((row) => row.tenantId === 'tenant-a')
        .map((row) => row.permissionId)
        .sort(),
    ).toEqual([10, 11]);
    expect(
      stored.filter((row) => row.tenantId === 'tenant-b'),
    ).toEqual([{ roleId: 2, permissionId: 12, tenantId: 'tenant-b' }]);
    expect(invalidated).toEqual([2]);
  });

  it('writes the same permission set to every tenant', async () => {
    const stored: StoredPermission[] = [
      { roleId: 2, permissionId: 12, tenantId: 'tenant-b' },
    ];
    const invalidated: number[] = [];
    const service = serviceWith(stored, invalidated);

    const role = await service.assignPermissionsForAllTenants(
      2,
      [10],
      'tenant-a',
    );

    expect(role?.permissions?.map((permission) => permission.id)).toEqual([10]);
    expect(
      stored
        .filter((row) => row.roleId === 2)
        .map((row) => `${row.tenantId}:${row.permissionId}`)
        .sort(),
    ).toEqual(['tenant-a:10', 'tenant-b:10']);
    expect(invalidated).toEqual([2]);
  });

  it('rejects assigning permissions to the superadmin role', async () => {
    const service = serviceWith([], []);
    await expect(
      service.assignPermissionsForAllTenants(1, [10], 'tenant-a'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('role permission backup', () => {
  it('exports permission codes for the active tenant', async () => {
    const stored: StoredPermission[] = [
      { roleId: 2, permissionId: 11, tenantId: 'tenant-a' },
      { roleId: 2, permissionId: 10, tenantId: 'tenant-a' },
      { roleId: 3, permissionId: 12, tenantId: 'tenant-b' },
    ];
    const service = serviceWith(stored, []);
    const payload = JSON.parse(await service.exportPermissions('tenant-a'));

    expect(payload.tenantCode).toBe('default');
    expect(payload.roles).toEqual([
      { roleCode: 'admin', permissionCodes: ['users.read', 'users.update'] },
      { roleCode: 'operator', permissionCodes: [] },
    ]);
  });

  it('imports listed roles into the active tenant only', async () => {
    const stored: StoredPermission[] = [
      { roleId: 2, permissionId: 12, tenantId: 'tenant-a' },
      { roleId: 3, permissionId: 12, tenantId: 'tenant-a' },
      { roleId: 2, permissionId: 12, tenantId: 'tenant-b' },
    ];
    const invalidated: number[] = [];
    const service = serviceWith(stored, invalidated);

    await service.importPermissions(
      JSON.stringify({
        roles: [{ roleCode: 'admin', permissionCodes: ['users.read'] }],
      }),
      'tenant-a',
    );

    expect(
      stored
        .filter((row) => row.roleId === 2 && row.tenantId === 'tenant-a')
        .map((row) => row.permissionId),
    ).toEqual([10]);
    expect(
      stored.filter((row) => row.roleId === 3 && row.tenantId === 'tenant-a'),
    ).toEqual([{ roleId: 3, permissionId: 12, tenantId: 'tenant-a' }]);
    expect(
      stored.filter((row) => row.tenantId === 'tenant-b'),
    ).toEqual([{ roleId: 2, permissionId: 12, tenantId: 'tenant-b' }]);
    expect(invalidated).toEqual([2]);
  });

  it('exports and imports one role on the active tenant', async () => {
    const stored: StoredPermission[] = [
      { roleId: 2, permissionId: 11, tenantId: 'tenant-a' },
      { roleId: 2, permissionId: 10, tenantId: 'tenant-a' },
      { roleId: 3, permissionId: 12, tenantId: 'tenant-a' },
      { roleId: 2, permissionId: 12, tenantId: 'tenant-b' },
    ];
    const invalidated: number[] = [];
    const service = serviceWith(stored, invalidated);
    const payload = JSON.parse(await service.exportRolePermissions(2, 'tenant-a'));

    expect(payload).toMatchObject({
      tenantCode: 'default',
      roleCode: 'admin',
      permissionCodes: ['users.read', 'users.update'],
    });

    await service.importRolePermissions(
      2,
      JSON.stringify({
        roleCode: 'admin',
        permissionCodes: ['roles.read'],
      }),
      'tenant-a',
    );

    expect(
      stored
        .filter((row) => row.roleId === 2 && row.tenantId === 'tenant-a')
        .map((row) => row.permissionId),
    ).toEqual([12]);
    expect(
      stored.filter((row) => row.roleId === 3 && row.tenantId === 'tenant-a'),
    ).toEqual([{ roleId: 3, permissionId: 12, tenantId: 'tenant-a' }]);
    expect(
      stored.filter((row) => row.tenantId === 'tenant-b'),
    ).toEqual([{ roleId: 2, permissionId: 12, tenantId: 'tenant-b' }]);
    expect(invalidated).toEqual([2]);
  });

  it('imports one role from a tenant backup and rejects a mismatched role file', async () => {
    const stored: StoredPermission[] = [
      { roleId: 2, permissionId: 12, tenantId: 'tenant-a' },
    ];
    const service = serviceWith(stored, []);

    await service.importRolePermissions(
      2,
      JSON.stringify({
        roles: [
          { roleCode: 'admin', permissionCodes: ['users.read'] },
          { roleCode: 'operator', permissionCodes: ['roles.read'] },
        ],
      }),
      'tenant-a',
    );
    expect(
      stored
        .filter((row) => row.roleId === 2 && row.tenantId === 'tenant-a')
        .map((row) => row.permissionId),
    ).toEqual([10]);
    expect(stored.filter((row) => row.roleId === 3)).toEqual([]);

    await expect(
      service.importRolePermissions(
        2,
        JSON.stringify({
          roleCode: 'operator',
          permissionCodes: ['roles.read'],
        }),
        'tenant-a',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects invalid JSON, the superadmin role, and unknown codes', async () => {
    const service = serviceWith([], []);
    await expect(
      service.importPermissions('{', 'tenant-a'),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.importPermissions(
        JSON.stringify({
          roles: [{ roleCode: 'superadmin', permissionCodes: [] }],
        }),
        'tenant-a',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.importPermissions(
        JSON.stringify({
          roles: [{ roleCode: 'admin', permissionCodes: ['missing.perm'] }],
        }),
        'tenant-a',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
