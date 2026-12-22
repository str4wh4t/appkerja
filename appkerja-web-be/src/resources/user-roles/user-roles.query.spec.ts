import { describe, expect, it } from 'bun:test';
import 'reflect-metadata';
import { PERMISSIONS_KEY } from '../auth/decorators/permissions.decorator.js';
import { UserRolesQuery } from './resolvers/user-roles.query.js';
import { UserRoleScopesQuery } from './resolvers/user-role-scopes.query.js';

describe('user roles query permissions', () => {
  it('guards userRolesFindAllPaginated with user_roles.read', () => {
    expect(
      Reflect.getMetadata(
        PERMISSIONS_KEY,
        UserRolesQuery.prototype.findAllPaginated,
      ),
    ).toEqual(['user_roles.read']);
  });

  it('keeps user role scope list and view on user_role_scopes.read', () => {
    expect(
      Reflect.getMetadata(
        PERMISSIONS_KEY,
        UserRoleScopesQuery.prototype.findAllPaginated,
      ),
    ).toEqual(['user_role_scopes.read']);
    expect(
      Reflect.getMetadata(
        PERMISSIONS_KEY,
        UserRoleScopesQuery.prototype.findOne,
      ),
    ).toEqual(['user_role_scopes.read']);
  });
});
