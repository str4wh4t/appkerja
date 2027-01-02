import { describe, expect, it } from 'bun:test';
import {
  DEFAULT_PAGINATION_LIMIT,
  MAX_PAGINATION_LIMIT,
  normalizePagination,
} from './pagination.js';

describe('normalizePagination', () => {
  it('applies defaults and computes zero-based skip', () => {
    expect(normalizePagination(undefined, undefined)).toEqual({
      page: 1,
      limit: DEFAULT_PAGINATION_LIMIT,
      skip: 0,
    });
  });

  it('clamps page to at least 1 and limit to maxLimit', () => {
    expect(normalizePagination(0, 999)).toEqual({
      page: 1,
      limit: MAX_PAGINATION_LIMIT,
      skip: 0,
    });
    expect(normalizePagination(3, 25)).toEqual({
      page: 3,
      limit: 25,
      skip: 50,
    });
  });

  it('supports custom defaultLimit and maxLimit bounds', () => {
    expect(normalizePagination(2, 120, { defaultLimit: 10, maxLimit: 50 })).toEqual({
      page: 2,
      limit: 50,
      skip: 50,
    });
  });
});
