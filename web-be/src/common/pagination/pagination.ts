export const DEFAULT_PAGINATION_LIMIT = 10;
export const MAX_PAGINATION_LIMIT = 250;

export interface NormalizedPagination {
  page: number;
  limit: number;
  skip: number;
}

/**
 * Clamp pagination inputs into safe positive bounds for database queries.
 */
export function normalizePagination(
  page?: number | null,
  limit?: number | null,
  options?: { defaultLimit?: number; maxLimit?: number },
): NormalizedPagination {
  const defaultLimit = options?.defaultLimit ?? DEFAULT_PAGINATION_LIMIT;
  const maxLimit = options?.maxLimit ?? MAX_PAGINATION_LIMIT;
  const rawPage = Number(page);
  const rawLimit = Number(limit);
  const safePage = Number.isFinite(rawPage) ? Math.max(1, Math.trunc(rawPage)) : 1;
  const safeLimit = Number.isFinite(rawLimit) && rawLimit !== 0
    ? Math.min(maxLimit, Math.max(1, Math.trunc(rawLimit)))
    : Math.min(maxLimit, Math.max(1, Math.trunc(defaultLimit)));

  return {
    page: safePage,
    limit: safeLimit,
    skip: (safePage - 1) * safeLimit,
  };
}
