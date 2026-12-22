import { describe, expect, it } from 'bun:test';
import { UsersService } from './users.service.js';
import { User } from './entities/user.entity.js';

function serviceWith(options: {
  existing: Array<{ id: number; roleId: number }>;
  targetRoles?: Array<{ code: string }>;
  deleted: number[];
}) {
  const service = Object.create(UsersService.prototype) as UsersService;
  Object.assign(service, {
    roleRepository: {
      find: async () => [{ id: 4, code: 'operator' }],
      findOne: async ({ where }: { where: { code?: string } }) => {
        if (where.code === 'superadmin') return { id: 1, code: 'superadmin' };
        if (where.code === 'admin') return { id: 3, code: 'admin' };
        return null;
      },
    },
    userRoleRepository: {
      find: async () => options.existing,
      delete: async ({ id }: { id: number }) => {
        options.deleted.push(id);
      },
      save: async (row: unknown) => row,
      create: (row: unknown) => row,
    },
    findOne: async () =>
      ({
        id: 'user-2',
        roles: options.targetRoles ?? [{ code: 'operator' }],
      }) as User,
    ensureTenantMembership: async () => undefined,
    invalidateUserCache: async () => undefined,
  });
  return service;
}

describe('usersAssignRoles empty roles', () => {
  it('allows an empty role list and removes roles that are not preserved', async () => {
    const deleted: number[] = [];
    const service = serviceWith({
      existing: [{ id: 10, roleId: 4 }],
      deleted,
    });
    await service.assignRoles('user-2', [], 'tenant-a', {
      id: 'admin-1',
      activeRoleCode: 'admin',
    } as User);
    expect(deleted).toEqual([10]);
  });

  it('keeps a preserved admin role when a non-superadmin sends no other role', async () => {
    const deleted: number[] = [];
    const service = serviceWith({
      existing: [
        { id: 11, roleId: 3 },
        { id: 12, roleId: 4 },
      ],
      targetRoles: [{ code: 'admin' }, { code: 'operator' }],
      deleted,
    });
    await service.assignRoles('user-2', [], 'tenant-a', {
      id: 'admin-1',
      activeRoleCode: 'admin',
    } as User);
    expect(deleted).toEqual([12]);
  });
});
