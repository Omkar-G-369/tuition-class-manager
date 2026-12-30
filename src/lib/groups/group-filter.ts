import { parseUuid } from '../shared/ids';
export type GroupFilter = { kind: 'all' } | { kind: 'none' } | { kind: 'group'; id: string };
export function parseGroupFilter(value: unknown): GroupFilter {
  const first = Array.isArray(value) ? value[0] : value;
  if (first === 'none') return { kind: 'none' };
  const id = parseUuid(first);
  return id ? { kind: 'group', id } : { kind: 'all' };
}
export function groupValue(filter: GroupFilter) {
  return filter.kind === 'group' ? filter.id : filter.kind;
}
export function groupHref(path: string, filter: GroupFilter, page = 1, date?: string) {
  const params = new URLSearchParams();
  if (filter.kind !== 'all') params.set('group', groupValue(filter));
  if (page > 1) params.set('page', String(page));
  if (date) params.set('date', date);
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}
