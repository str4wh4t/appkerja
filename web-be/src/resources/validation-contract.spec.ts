import 'reflect-metadata';
import { describe, expect, it } from 'bun:test';
import { validateSync } from 'class-validator';
import { UserCreateInput } from './users/dto/user-create.input.js';
import { UsersOwnUpdateProfileInput } from './users/dto/users-own-update-profile.input.js';
import { UnitCreateInput } from './units/dto/unit-create.input.js';
import { UnitUpdateInput } from './units/dto/unit-update.input.js';
import { TenantCreateInput } from './tenants/dto/tenant-create.input.js';
import { TenantUpdateInput } from './tenants/dto/tenant-update.input.js';

const errorsFor = (input: object, field: string) =>
  validateSync(input).filter((error) => error.property === field);

describe('Validation contracts', () => {
  it('enforces username format and length for user creation', () => {
    for (const username of ['ab', 'bad name', 'x'.repeat(101)]) {
      expect(errorsFor(Object.assign(new UserCreateInput(), { username }), 'username').length).toBeGreaterThan(0);
    }
    expect(errorsFor(Object.assign(new UserCreateInput(), { username: 'valid.user-1' }), 'username')).toHaveLength(0);
  });

  it('checks last name limits on user and own profile inputs', () => {
    for (const Input of [UserCreateInput, UsersOwnUpdateProfileInput]) {
      expect(errorsFor(Object.assign(new Input(), { lastName: 'x'.repeat(256) }), 'lastName').length).toBeGreaterThan(0);
      expect(errorsFor(Object.assign(new Input(), { lastName: 'x'.repeat(255) }), 'lastName')).toHaveLength(0);
    }
  });

  it('rejects blank and oversized unit and tenant names on create and update', () => {
    for (const [Input, max] of [[UnitCreateInput, 100], [UnitUpdateInput, 100], [TenantCreateInput, 255], [TenantUpdateInput, 255]] as const) {
      for (const name of [null, '', '   ', 'x'.repeat(max + 1)]) {
        expect(errorsFor(Object.assign(new Input(), { name }), 'name').length).toBeGreaterThan(0);
      }
      expect(errorsFor(Object.assign(new Input(), { name: 'x'.repeat(max) }), 'name')).toHaveLength(0);
    }
  });
});
