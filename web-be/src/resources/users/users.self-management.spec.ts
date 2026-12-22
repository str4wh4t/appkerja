import { describe, expect, it } from 'bun:test';
import { ForbiddenException } from '@nestjs/common';
import { UsersService } from './users.service.js';
import { User } from './entities/user.entity.js';

function serviceWith(findOne: (args: unknown) => Promise<unknown>) {
  const service = Object.create(UsersService.prototype) as UsersService;
  Object.assign(service, {
    roleRepository: { findOne },
  });
  return service;
}

describe('own user record', () => {
  it('rejects when the target is the caller', () => {
    const service = serviceWith(async () => null);
    expect(() =>
      (service as unknown as {
        assertNotOwnUserRecord: (
          currentUser: User | undefined,
          targetId: string,
          message: string,
        ) => void;
      }).assertNotOwnUserRecord(
        { id: 'user-1' } as User,
        'user-1',
        'You cannot update your own user record here. Use usersOwnUpdateProfile.',
      ),
    ).toThrow(ForbiddenException);
  });

  it('allows a different user', () => {
    const service = serviceWith(async () => null);
    expect(() =>
      (service as unknown as {
        assertNotOwnUserRecord: (
          currentUser: User | undefined,
          targetId: string,
          message: string,
        ) => void;
      }).assertNotOwnUserRecord({ id: 'user-1' } as User, 'user-2', 'nope'),
    ).not.toThrow();
  });
});

describe('admin role assignment', () => {
  const adminRole = { id: 3, code: 'admin' };

  it('rejects a non-superadmin who adds the admin role', async () => {
    const service = serviceWith(async () => adminRole);
    const caller = { id: 'op', roles: [{ code: 'operator' }] } as User;
    await expect(
      (service as unknown as {
        assertCallerMayGrantAdminRole: (
          currentUser: User | undefined,
          roleIds: number[] | undefined,
          targetAlreadyHasAdmin: boolean,
        ) => Promise<void>;
      }).assertCallerMayGrantAdminRole(caller, [3], false),
    ).rejects.toThrow('Only a superadmin can assign the admin role.');
  });

  it('allows a superadmin to add the admin role', async () => {
    const service = serviceWith(async () => adminRole);
    const caller = { id: 'sa', roles: [{ code: 'superadmin' }] } as User;
    await (
      service as unknown as {
        assertCallerMayGrantAdminRole: (
          currentUser: User | undefined,
          roleIds: number[] | undefined,
          targetAlreadyHasAdmin: boolean,
        ) => Promise<void>;
      }
    ).assertCallerMayGrantAdminRole(caller, [3], false);
  });

  it('allows resending the admin role when the target already has it', async () => {
    const service = serviceWith(async () => {
      throw new Error('should not look up the role');
    });
    const caller = { id: 'admin-user', roles: [{ code: 'admin' }] } as User;
    await (
      service as unknown as {
        assertCallerMayGrantAdminRole: (
          currentUser: User | undefined,
          roleIds: number[] | undefined,
          targetAlreadyHasAdmin: boolean,
        ) => Promise<void>;
      }
    ).assertCallerMayGrantAdminRole(caller, [3], true);
  });
});
