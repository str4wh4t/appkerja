import { describe, expect, it } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import {
  activeRolePermissionCodes,
  isActiveSuperadmin,
  resolveSessionSelection,
  type SessionAssignmentRow,
} from './session-access.js';

const admin: SessionAssignmentRow = {
  id: 1,
  createdAt: '2026-01-01T00:00:00.000Z',
  role: { code: 'admin' },
  userRoleScopes: [],
};

const operator: SessionAssignmentRow = {
  id: 2,
  createdAt: '2026-02-01T00:00:00.000Z',
  role: { code: 'operator' },
  userRoleScopes: [
    { id: 20, scopeType: 'units', scopeId: 'unit-b' },
    { id: 10, scopeType: 'units', scopeId: 'unit-a' },
  ],
};

describe('resolveSessionSelection', () => {
  it('picks the earliest role and the earliest unit scope', () => {
    expect(resolveSessionSelection([operator, admin], null, null)).toEqual({
      activeRoleCode: 'admin',
      activeUnitId: null,
    });
    expect(resolveSessionSelection([operator], null, null)).toEqual({
      activeRoleCode: 'operator',
      activeUnitId: 'unit-a',
    });
  });

  it('keeps a requested unit that belongs to the role', () => {
    expect(resolveSessionSelection([operator], 'operator', 'unit-b')).toEqual({
      activeRoleCode: 'operator',
      activeUnitId: 'unit-b',
    });
  });

  it('rejects a unit on a role that has no scope', () => {
    expect(() => resolveSessionSelection([admin], 'admin', 'unit-a')).toThrow(
      BadRequestException,
    );
  });
});

describe('active role permissions', () => {
  it('uses only the selected role', () => {
    const codes = activeRolePermissionCodes({
      activeRoleCode: 'operator',
      roles: [
        { code: 'admin', permissions: [{ code: 'users.read' }] },
        { code: 'operator', permissions: [{ code: 'units.read' }] },
      ],
    });
    expect([...codes]).toEqual(['units.read']);
    expect(
      isActiveSuperadmin({ activeRoleCode: 'operator' }),
    ).toBe(false);
    expect(
      isActiveSuperadmin({ activeRoleCode: 'superadmin' }),
    ).toBe(true);
  });
});
