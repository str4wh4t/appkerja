/** Shared PostgreSQL schema for the product model. */
export const SHARED_DB_SCHEMA = 'public';

const TENANT_SCHEMA_PREFIX = 't_';
const PG_IDENT_MAX_LEN = 63;

/**
 * PostgreSQL schema name for tenant-only custom objects.
 * Created on demand — not for every tenant, and never a copy of public tables.
 *
 * Example: tenant code `default` → `t_default`
 */
export function tenantCustomSchemaName(tenantCode: string): string {
  const slug = tenantCode
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_');

  if (!slug) {
    throw new Error('tenant.code is required to derive a custom schema name');
  }

  const name = `${TENANT_SCHEMA_PREFIX}${slug}`;
  if (name.length > PG_IDENT_MAX_LEN) {
    throw new Error(
      `Derived tenant schema name exceeds PostgreSQL identifier length (63): ${name}`,
    );
  }

  if (name === SHARED_DB_SCHEMA || name.startsWith('pg_')) {
    throw new Error(`Reserved PostgreSQL schema name: ${name}`);
  }

  return name;
}
