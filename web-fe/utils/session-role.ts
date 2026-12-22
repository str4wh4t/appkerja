export type SessionRoleSource = {
  activeRoleCode?: string | null;
  roles?: Array<{ code?: string | null } | null> | null;
};

export const NO_ROLE_PATH = "/auth/no-role";

export function sessionHasActiveRole(
  me: SessionRoleSource | null | undefined,
): boolean {
  const code = String(me?.activeRoleCode || "").trim().toLowerCase();
  if (!code) return false;
  return (me?.roles ?? []).some(
    (role) => String(role?.code || "").trim().toLowerCase() === code,
  );
}
