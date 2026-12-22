import { describe, expect, it } from 'bun:test';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { UsersService } from './users.service.js';
import { User } from './entities/user.entity.js';

type Store = {
  memberships: Array<{ userId: string; tenantId: string }>;
  roles: Array<{ userId: string; roleId: number; tenantId: string }>;
};

function serviceWith(options: {
  store: Store;
  target?: User | null;
  destination?: { id: string } | null;
  roleRows?: Array<{ id: number; code: string }>;
  targetIsSuperadmin?: boolean;
}) {
  const store = options.store;
  const service = Object.create(UsersService.prototype) as UsersService;
  const userTenantRepository = {
    findOne: async ({
      where,
    }: {
      where: { userId: string; tenantId: string };
    }) =>
      store.memberships.find(
        (row) => row.userId === where.userId && row.tenantId === where.tenantId,
      ) ?? null,
  };
  const userRoleRepository = {
    find: async () => [],
    findOne: async () => null,
    delete: async () => undefined,
    save: async () => undefined,
    create: (row: unknown) => row,
  };
  Object.assign(service, {
    tenantRepository: {
      findOne: async () =>
        'destination' in options ? options.destination : { id: 'tenant-b' },
    },
    userTenantRepository,
    userRoleRepository,
    roleRepository: {
      find: async () =>
        options.roleRows ?? [{ id: 4, code: 'operator' }],
      findOne: async ({ where }: { where: { code?: string } }) => {
        if (where.code === 'superadmin') return { id: 1, code: 'superadmin' };
        return null;
      },
    },
    userRepository: {
      manager: {
        transaction: async (
          work: (manager: {
            getRepository: (entity: { name: string }) => unknown;
          }) => Promise<void>,
        ) => {
          const userTenantRepo = {
            findOne: userTenantRepository.findOne,
            create: (row: { userId: string; tenantId: string }) => row,
            save: async (row: { userId: string; tenantId: string }) => {
              store.memberships.push(row);
              return row;
            },
            delete: async ({
              userId,
              tenantId,
            }: {
              userId: string;
              tenantId: string;
            }) => {
              store.memberships = store.memberships.filter(
                (row) => !(row.userId === userId && row.tenantId === tenantId),
              );
            },
            count: async ({ where }: { where: { userId: string } }) =>
              store.memberships.filter((row) => row.userId === where.userId)
                .length,
          };
          const userRoleRepo = {
            delete: async ({
              userId,
              tenantId,
            }: {
              userId: string;
              tenantId: string;
            }) => {
              store.roles = store.roles.filter(
                (row) => !(row.userId === userId && row.tenantId === tenantId),
              );
            },
            create: (row: {
              userId: string;
              roleId: number;
              tenantId: string;
            }) => row,
            save: async (row: {
              userId: string;
              roleId: number;
              tenantId: string;
            }) => {
              store.roles.push(row);
              return row;
            },
          };
          await work({
            getRepository: (entity: { name: string }) =>
              entity.name === 'UserTenant' ? userTenantRepo : userRoleRepo,
          });
        },
      },
    },
    findOne: async () =>
      options.target === undefined
        ? ({
            id: 'user-2',
            roles: [{ code: 'operator' }],
          } as User)
        : options.target,
    isSuperadmin: async () => Boolean(options.targetIsSuperadmin),
    invalidateUserCache: async () => undefined,
  });
  return service;
}

const superadminCaller = {
  id: 'sa-1',
  activeRoleCode: 'superadmin',
  activeTenantId: 'tenant-a',
} as User;

describe('usersMoveTenant', () => {
  it('rejects a caller whose session role is not superadmin', async () => {
    const service = serviceWith({
      store: { memberships: [], roles: [] },
    });
    await expect(
      service.moveTenant(
        {
          userId: 'user-2',
          destinationTenantId: 'tenant-b',
          roleIds: [4],
        },
        {
          id: 'admin-1',
          activeRoleCode: 'admin',
          activeTenantId: 'tenant-a',
        } as User,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects moving the caller’s own record', async () => {
    const service = serviceWith({
      store: { memberships: [], roles: [] },
    });
    await expect(
      service.moveTenant(
        {
          userId: 'sa-1',
          destinationTenantId: 'tenant-b',
          roleIds: [4],
        },
        superadminCaller,
      ),
    ).rejects.toThrow('You cannot move your own user record.');
  });

  it('rejects an empty role list', async () => {
    const service = serviceWith({
      store: { memberships: [], roles: [] },
    });
    await expect(
      service.moveTenant(
        {
          userId: 'user-2',
          destinationTenantId: 'tenant-b',
          roleIds: [],
        },
        superadminCaller,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects a superadmin target', async () => {
    const service = serviceWith({
      store: {
        memberships: [{ userId: 'user-2', tenantId: 'tenant-a' }],
        roles: [],
      },
      targetIsSuperadmin: true,
    });
    await expect(
      service.moveTenant(
        {
          userId: 'user-2',
          destinationTenantId: 'tenant-b',
          roleIds: [4],
        },
        superadminCaller,
      ),
    ).rejects.toThrow('Cannot move a superadmin user.');
  });

  it('removes the source tenant and replaces destination roles', async () => {
    const store: Store = {
      memberships: [{ userId: 'user-2', tenantId: 'tenant-a' }],
      roles: [
        { userId: 'user-2', roleId: 4, tenantId: 'tenant-a' },
        { userId: 'user-2', roleId: 5, tenantId: 'tenant-b' },
      ],
    };
    const service = serviceWith({
      store,
      roleRows: [
        { id: 4, code: 'operator' },
        { id: 6, code: 'guest' },
      ],
    });
    await service.moveTenant(
      {
        userId: 'user-2',
        destinationTenantId: 'tenant-b',
        roleIds: [4, 6],
        removeSourceTenant: true,
      },
      superadminCaller,
    );
    expect(store.memberships).toEqual([
      { userId: 'user-2', tenantId: 'tenant-b' },
    ]);
    expect(store.roles).toEqual([
      { userId: 'user-2', roleId: 4, tenantId: 'tenant-b' },
      { userId: 'user-2', roleId: 6, tenantId: 'tenant-b' },
    ]);
  });

  it('keeps the source tenant when removeSourceTenant is false', async () => {
    const store: Store = {
      memberships: [{ userId: 'user-2', tenantId: 'tenant-a' }],
      roles: [{ userId: 'user-2', roleId: 4, tenantId: 'tenant-a' }],
    };
    const service = serviceWith({
      store,
      roleRows: [
        { id: 4, code: 'operator' },
        { id: 3, code: 'admin' },
      ],
    });
    await service.moveTenant(
      {
        userId: 'user-2',
        destinationTenantId: 'tenant-b',
        roleIds: [4, 3],
        removeSourceTenant: false,
      },
      superadminCaller,
    );
    expect(store.memberships).toEqual([
      { userId: 'user-2', tenantId: 'tenant-a' },
      { userId: 'user-2', tenantId: 'tenant-b' },
    ]);
    expect(store.roles).toEqual([
      { userId: 'user-2', roleId: 4, tenantId: 'tenant-a' },
      { userId: 'user-2', roleId: 4, tenantId: 'tenant-b' },
      { userId: 'user-2', roleId: 3, tenantId: 'tenant-b' },
    ]);
  });

  it('rejects a destination tenant the user already belongs to', async () => {
    const store: Store = {
      memberships: [
        { userId: 'user-2', tenantId: 'tenant-a' },
        { userId: 'user-2', tenantId: 'tenant-b' },
      ],
      roles: [
        { userId: 'user-2', roleId: 4, tenantId: 'tenant-a' },
        { userId: 'user-2', roleId: 3, tenantId: 'tenant-b' },
      ],
    };
    const service = serviceWith({ store });
    await expect(
      service.moveTenant(
        {
          userId: 'user-2',
          destinationTenantId: 'tenant-b',
          roleIds: [4],
        },
        superadminCaller,
      ),
    ).rejects.toThrow('User already belongs to the destination tenant.');
    expect(store.memberships).toEqual([
      { userId: 'user-2', tenantId: 'tenant-a' },
      { userId: 'user-2', tenantId: 'tenant-b' },
    ]);
    expect(store.roles).toEqual([
      { userId: 'user-2', roleId: 4, tenantId: 'tenant-a' },
      { userId: 'user-2', roleId: 3, tenantId: 'tenant-b' },
    ]);
  });

  it('rejects a missing destination tenant', async () => {
    const service = serviceWith({
      store: { memberships: [], roles: [] },
      destination: null,
    });
    await expect(
      service.moveTenant(
        {
          userId: 'user-2',
          destinationTenantId: 'tenant-b',
          roleIds: [4],
        },
        superadminCaller,
      ),
    ).rejects.toThrow(NotFoundException);
  });
});
