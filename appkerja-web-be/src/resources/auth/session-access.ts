import { BadRequestException } from '@nestjs/common';
import { SUPERADMIN_ROLE_CODE } from '../roles/entities/role.entity.js';

export const UNITS_SCOPE_TYPE = 'units';

export type SessionScopeRow = {
  id: number;
  scopeType?: string | null;
  scopeId?: string | null;
};

export type SessionAssignmentRow = {
  id: number;
  createdAt?: Date | string | null;
  role?: { code?: string | null } | null;
  userRoleScopes?: SessionScopeRow[] | null;
};

export type SessionSelection = {
  activeRoleCode: string | null;
  activeUnitId: string | null;
};

export function sortedUnitScopes(
  scopes: SessionScopeRow[] | null | undefined,
): SessionScopeRow[] {
  return [...(scopes ?? [])]
    .filter(
      (row) =>
        String(row.scopeType || '').toLowerCase() === UNITS_SCOPE_TYPE &&
        String(row.scopeId || '').trim().length > 0,
    )
    .sort((a, b) => a.id - b.id);
}

export function sortSessionAssignments<T extends SessionAssignmentRow>(
  rows: T[],
): T[] {
  return [...rows].sort((a, b) => {
    const at = new Date(a.createdAt ?? 0).getTime();
    const bt = new Date(b.createdAt ?? 0).getTime();
    if (at !== bt) return at - bt;
    return a.id - b.id;
  });
}

/**
 * Satu sesi: role yang diminta, atau role pertama bila kosong.
 * Role berscope memakai unit yang diminta, atau unit pertama bila kosong.
 * Role tanpa scope tidak membawa unit.
 */
export function resolveSessionSelection(
  assignments: SessionAssignmentRow[],
  requestedRole: string | null,
  requestedUnit: string | null,
): SessionSelection {
  const ordered = sortSessionAssignments(assignments);
  if (ordered.length === 0) {
    return { activeRoleCode: null, activeUnitId: null };
  }

  const roleCode = requestedRole?.trim() || null;
  const chosen = roleCode
    ? ordered.find((row) => row.role?.code === roleCode)
    : ordered[0];
  if (!chosen?.role?.code) {
    throw new BadRequestException(
      `activeRoleCode "${roleCode}" bukan role yang dimiliki user`,
    );
  }

  const scopes = sortedUnitScopes(chosen.userRoleScopes);
  const unitId = requestedUnit?.trim() || null;
  if (scopes.length === 0) {
    if (unitId) {
      throw new BadRequestException('Role ini tidak memiliki unit scope.');
    }
    return { activeRoleCode: chosen.role.code, activeUnitId: null };
  }
  if (!unitId) {
    return {
      activeRoleCode: chosen.role.code,
      activeUnitId: String(scopes[0].scopeId),
    };
  }
  const match = scopes.find((row) => String(row.scopeId) === unitId);
  if (!match) {
    throw new BadRequestException(
      'Unit ini bukan scope dari role yang dipilih.',
    );
  }
  return { activeRoleCode: chosen.role.code, activeUnitId: unitId };
}

export function isActiveSuperadmin(user: {
  activeRoleCode?: string | null;
}): boolean {
  return user.activeRoleCode?.trim() === SUPERADMIN_ROLE_CODE;
}

export function activeRolePermissionCodes(user: {
  activeRoleCode?: string | null;
  roles?: Array<{
    code?: string | null;
    permissions?: Array<{ code?: string | null }> | null;
  }> | null;
}): Set<string> {
  const code = user.activeRoleCode?.trim();
  if (!code) return new Set();
  const role = user.roles?.find((row) => row.code === code);
  const codes = new Set<string>();
  for (const permission of role?.permissions ?? []) {
    const value = String(permission?.code || '').trim();
    if (value) codes.add(value);
  }
  return codes;
}
