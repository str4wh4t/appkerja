/** Rows per page on server tables. There is no option to load every row. */
export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100, 250] as const;

export function isAllowedPageSize(value: number): boolean {
  return (PAGE_SIZE_OPTIONS as readonly number[]).includes(value);
}
