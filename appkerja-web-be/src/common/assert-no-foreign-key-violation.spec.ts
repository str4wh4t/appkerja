import { describe, expect, it } from 'bun:test';
import { ConflictException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { assertNoForeignKeyViolation } from './assert-no-foreign-key-violation.js';

describe('assertNoForeignKeyViolation', () => {
  it('maps PostgreSQL foreign_key_violation to a conflict', () => {
    const error = new QueryFailedError('DELETE', [], { code: '23503' } as any);
    expect(() => assertNoForeignKeyViolation(error)).toThrow(ConflictException);
  });

  it('rethrows other database errors', () => {
    const error = new QueryFailedError('DELETE', [], { code: '23505' } as any);
    expect(() => assertNoForeignKeyViolation(error)).toThrow(QueryFailedError);
  });
});
