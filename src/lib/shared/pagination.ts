// Page numbers for long lists. The page number comes from the address bar (?page=3), which anyone can
// edit, so it is checked here and can never be negative, zero, fractional, huge or text.
export const PAGE_SIZE = 10;
export const MAX_PAGE = 10_000;

/** Returns a whole number from 1 to MAX_PAGE. Anything unexpected means page 1. */
export function parsePage(value: unknown): number {
  const first = Array.isArray(value) ? value[0] : value;
  if (typeof first !== 'string' || !/^[0-9]{1,5}$/.test(first)) return 1;
  const n = Number(first);
  return n >= 1 && n <= MAX_PAGE ? n : 1;
}

/** How many pages hold `count` rows. An empty list still has one (empty) page. */
export function totalPages(count: number, size: number = PAGE_SIZE): number {
  if (!Number.isFinite(count) || count <= 0) return 1;
  return Math.ceil(count / size);
}

/** A page number that exists: never below 1, never past the last page. */
export function clampPage(page: number, pages: number): number {
  return Math.min(Math.max(1, Math.floor(page)), Math.max(1, pages));
}

/** First and last row of a page, counting from 0 and including both ends (what Supabase .range() expects). */
export function pageRange(page: number, size: number = PAGE_SIZE): { from: number; to: number } {
  const from = (Math.max(1, Math.floor(page)) - 1) * size;
  return { from, to: from + size - 1 };
}

/** Link for a page. Page 1 has no parameter, so the first page keeps its clean address. */
export function pageHref(basePath: string, page: number): string {
  return page <= 1 ? basePath : `${basePath}?page=${page}`;
}