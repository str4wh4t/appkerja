import { getUserMe } from "./auth.service";

const SUPERADMIN_ROLE_CODE = "superadmin";
const ALL_PERMISSIONS = "*";

export type PermissionCode = string;

let cachedPermissionCodes: Set<PermissionCode> | null = null;
let cachedSessionKey: string | null = null;
let cachePromise: Promise<Set<PermissionCode>> | null = null;

const readSessionKey = (): string => {
  if (!import.meta.client) return "";
  const token = localStorage.getItem("accessToken");
  if (!token) return "";
  try {
    const payloadPart = token.split(".")[1];
    if (!payloadPart) return "";
    const normalized = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded)) as {
      sub?: string | null;
      impersonatedByUserId?: string | null;
      activeRoleCode?: string | null;
      activeUnitId?: string | null;
    };
    return [
      String(payload.sub || ""),
      String(payload.impersonatedByUserId || ""),
      String(payload.activeRoleCode || ""),
      String(payload.activeUnitId || ""),
    ].join(":");
  } catch {
    return "";
  }
};

/**
 * Loads permission codes for the active role only.
 * Superadmin is all permissions only when that role is the session role.
 * The cache includes the signed-in user, the active role, and the active unit.
 */
export const getCurrentUserPermissionCodes = async (): Promise<Set<PermissionCode>> => {
  const sessionKey = readSessionKey();
  if (cachedSessionKey !== sessionKey) {
    cachedPermissionCodes = null;
    cachePromise = null;
    cachedSessionKey = sessionKey;
  }
  if (cachedPermissionCodes) {
    return new Set(cachedPermissionCodes);
  }
  if (cachePromise) {
    const fromPending = await cachePromise;
    return new Set(fromPending);
  }

  cachePromise = (async () => {
    const me = (await getUserMe()).data?.usersMe;
    const activeRole = String(me?.activeRoleCode || "").trim().toLowerCase();
    if (!activeRole) {
      return new Set<PermissionCode>();
    }
    if (activeRole === SUPERADMIN_ROLE_CODE) {
      return new Set<PermissionCode>([ALL_PERMISSIONS]);
    }

    const role = (me?.roles ?? []).find(
      (row) => String(row?.code || "").trim().toLowerCase() === activeRole,
    );
    const permissionCodes = new Set<PermissionCode>();
    for (const permission of role?.permissions ?? []) {
      const code = String(permission?.code || "").trim();
      if (code) permissionCodes.add(code);
    }
    return permissionCodes;
  })();

  try {
    const codes = await cachePromise;
    if (readSessionKey() === sessionKey) {
      cachedPermissionCodes = codes;
      cachedSessionKey = sessionKey;
    }
    return new Set(codes);
  } finally {
    if (cachedSessionKey === sessionKey) cachePromise = null;
  }
};

export const isSuperAdminPermissionSet = (permissionCodes: Set<PermissionCode>): boolean =>
  permissionCodes.has(ALL_PERMISSIONS);

/** User id (`sub`) of the signed-in session. Empty when there is no access token. */
export const readSessionUserId = (): string => {
  const key = readSessionKey();
  return key.split(":")[0] || "";
};

/** True when the access token was issued by usersImpersonate. */
export const isSessionImpersonating = (): boolean => {
  const key = readSessionKey();
  return Boolean((key.split(":")[1] || "").trim());
};

export const hasPermission = (
  permissionCodes: Set<PermissionCode>,
  requiredPermission?: PermissionCode,
): boolean => {
  if (!requiredPermission) return true;
  if (permissionCodes.has(ALL_PERMISSIONS)) return true;
  return permissionCodes.has(requiredPermission);
};

export const hasAnyPermission = (
  permissionCodes: Set<PermissionCode>,
  requiredPermissions: PermissionCode[],
): boolean => {
  if (permissionCodes.has(ALL_PERMISSIONS)) return true;
  return requiredPermissions.some((perm) => permissionCodes.has(perm));
};

export const clearUserPermissionsCache = () => {
  cachedPermissionCodes = null;
  cachedSessionKey = null;
  cachePromise = null;
};
