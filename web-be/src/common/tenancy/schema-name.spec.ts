import { describe, expect, it } from 'bun:test';
import { SHARED_DB_SCHEMA, tenantCustomSchemaName } from './schema-name.js';

describe('tenantCustomSchemaName', () => {
  it('keeps the shared product schema name', () => {
    expect(SHARED_DB_SCHEMA).toBe('public');
  });

  it('derives t_<code> and rejects reserved names', () => {
    expect(tenantCustomSchemaName('Default')).toBe('t_default');
    expect(tenantCustomSchemaName('Kampus A')).toBe('t_kampus_a');
    expect(tenantCustomSchemaName('public')).toBe('t_public');
    expect(() => tenantCustomSchemaName('   ')).toThrow(/required/);
    expect(() => tenantCustomSchemaName('x'.repeat(70))).toThrow(/63/);
  });
});
