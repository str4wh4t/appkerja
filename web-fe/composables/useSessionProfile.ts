import {
  exitImpersonateUser,
  getActiveTenant,
  getUserMe,
  setActiveRole,
} from "@/services/graphql/auth.service";

export type SessionRoleOption = {
  key: string;
  code: string;
  name: string;
  unitId: string | null;
  unitLabel: string;
};

const userName = ref("User");
const userEmail = ref("-");
const avatarUrl = ref<string | null>(null);
const activeRoleCode = ref<string | null>(null);
const activeRoleName = ref("");
const activeUnitId = ref<string | null>(null);
const activeUnitLabel = ref("");
const roles = ref<SessionRoleOption[]>([]);
const tenantName = ref("-");
const tenantAddress = ref("-");
const isImpersonating = ref(false);

const activeRoleLabel = computed(() => {
  const selected = activeRoleName.value.trim();
  if (selected) return selected;
  if (roles.value.length === 1) {
    return roles.value[0]?.name?.trim() || roles.value[0]?.code?.trim() || "";
  }
  return "";
});
const canSwitchRole = computed(() => roles.value.length > 1);

const parseJwtPayload = (token: string): Record<string, unknown> | null => {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    return JSON.parse(atob(padded)) as Record<string, unknown>;
  } catch {
    return null;
  }
};

export const isAccessTokenExpired = (): boolean => {
  if (!import.meta.client) return false;
  const token = localStorage.getItem("accessToken");
  if (!token) return true;
  const payload = parseJwtPayload(token);
  const exp = payload?.exp;
  if (typeof exp !== "number") return false;
  return Date.now() >= exp * 1000;
};

export const isAuthFailureMessage = (message?: string | null) => {
  const text = String(message || "").toLowerCase();
  return (
    text.includes("unauthenticated") ||
    text.includes("unauthorized") ||
    text.includes("jwt expired") ||
    text.includes("token expired") ||
    text.includes("invalid token") ||
    text.includes("session expired")
  );
};

const readTokenState = () => {
  if (!import.meta.client) return;
  const token = localStorage.getItem("accessToken");
  if (!token) {
    isImpersonating.value = false;
    activeRoleCode.value = null;
    activeUnitId.value = null;
    return;
  }
  const payload = parseJwtPayload(token);
  isImpersonating.value = Boolean(payload?.impersonatedByUserId);
  const code = payload?.activeRoleCode;
  activeRoleCode.value = typeof code === "string" && code.trim() ? code.trim() : null;
  const unit = payload?.activeUnitId;
  activeUnitId.value = typeof unit === "string" && unit.trim() ? unit.trim() : null;
};

const applyRoleLabel = () => {
  const code = activeRoleCode.value;
  if (!code) {
    activeRoleName.value = "";
    activeUnitLabel.value = "";
    return;
  }
  const unitId = activeUnitId.value || "";
  const matched = roles.value.find(
    (role) =>
      role.code.toLowerCase() === code.toLowerCase() &&
      (role.unitId || "") === unitId,
  );
  activeRoleName.value = matched?.name || code;
  activeUnitLabel.value = matched?.unitLabel || "";
};

let refreshPromise: Promise<void> | null = null;

const refreshSessionProfile = async () => {
  if (!import.meta.client) return;
  if (!localStorage.getItem("accessToken")) {
    userName.value = "User";
    userEmail.value = "-";
    avatarUrl.value = null;
    roles.value = [];
    activeRoleCode.value = null;
    activeRoleName.value = "";
    activeUnitId.value = null;
    activeUnitLabel.value = "";
    tenantName.value = "-";
    tenantAddress.value = "-";
    isImpersonating.value = false;
    return;
  }

  readTokenState();
  applyRoleLabel();

  try {
    const [userResponse, tenantResponse] = await Promise.all([
      getUserMe(),
      getActiveTenant(),
    ]);
    const user = userResponse.data?.usersMe;
    userName.value = user?.fullname?.trim() || user?.username || user?.email || "User";
    userEmail.value = user?.email || "-";
    avatarUrl.value = user?.avatarUrl?.trim() ? user.avatarUrl.trim() : null;

    roles.value = (user?.roles || []).flatMap((role) => {
      const code = role?.code?.trim() || "";
      if (!code) return [];
      const name = role?.name?.trim() || code;
      const scopes = (role?.unitScopes || []).flatMap((scope) => {
        const unitId = scope?.unitId?.trim() || "";
        if (!unitId) return [];
        return [{ unitId, label: scope?.label?.trim() || unitId }];
      });
      if (scopes.length === 0) {
        return [{ key: code, code, name, unitId: null, unitLabel: "" }];
      }
      return scopes.map((scope) => ({
        key: `${code}:${scope.unitId}`,
        code,
        name,
        unitId: scope.unitId,
        unitLabel: scope.label,
      }));
    });

    const fromUser = user?.activeRoleCode?.trim();
    if (fromUser) activeRoleCode.value = fromUser;
    activeUnitId.value = user?.activeUnitId?.trim() || null;
    applyRoleLabel();

    const tenant = tenantResponse.data?.authActiveTenant;
    tenantName.value = tenant?.name?.trim() || "-";
    tenantAddress.value = tenant?.address?.trim() || "-";
  } catch {
    applyRoleLabel();
  }
};

export const useSessionProfile = () => {
  const refresh = () => {
    if (!refreshPromise) {
      refreshPromise = refreshSessionProfile().finally(() => {
        refreshPromise = null;
      });
    }
    return refreshPromise;
  };

  const switchActiveRole = async (code: string, unitId?: string | null) => {
    const response = await setActiveRole(code, unitId);
    const auth = response.data?.authSetActiveRole;
    if (!auth?.access_token || !auth?.refresh_token) {
      throw new Error("Switch role token response is invalid.");
    }
    localStorage.setItem("accessToken", auth.access_token);
    localStorage.setItem("refreshToken", auth.refresh_token);
    window.location.assign("/dashboards/dashboard");
  };

  const exitImpersonationSession = async () => {
    const response = await exitImpersonateUser();
    const auth = response.data?.usersExitImpersonate;
    if (!auth?.access_token || !auth?.refresh_token) {
      throw new Error("Exit impersonation token response is invalid.");
    }
    localStorage.setItem("accessToken", auth.access_token);
    localStorage.setItem("refreshToken", auth.refresh_token);
    window.location.assign("/dashboards/dashboard");
  };

  return {
    userName,
    userEmail,
    avatarUrl,
    activeRoleCode,
    activeRoleName,
    activeRoleLabel,
    activeUnitId,
    activeUnitLabel,
    roles,
    tenantName,
    tenantAddress,
    isImpersonating,
    canSwitchRole,
    refresh,
    switchActiveRole,
    exitImpersonationSession,
  };
};
