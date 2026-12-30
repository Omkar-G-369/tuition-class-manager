import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { groupHref, groupValue, type GroupFilter } from '@/lib/groups/group-filter';

export function GroupChips({ groups, filter, path, date }: {
  groups: { id: string; name: string }[]; filter: GroupFilter; path: string; date?: string;
}) {
  return <Chips groups={groups} filter={filter} path={path} date={date} />;
}
async function Chips({ groups, filter, path, date }: {
  groups: { id: string; name: string }[]; filter: GroupFilter; path: string; date?: string;
}) {
  const t = await getTranslations('Groups');
  const items: { label: string; filter: GroupFilter }[] = [
    { label: t('all'), filter: { kind: 'all' } },
    ...groups.map(g => ({ label: g.name, filter: { kind: 'group' as const, id: g.id } })),
    { label: t('none'), filter: { kind: 'none' } },
  ];
  return <nav aria-label={t('title')} className="flex flex-wrap gap-2">
    {items.map(item => <Link key={groupValue(item.filter)} href={groupHref(path, item.filter, 1, date)}
      aria-current={groupValue(item.filter) === groupValue(filter) ? 'true' : undefined}
      className={`focus-ring rounded-full border px-3 py-2 text-sm font-semibold ${groupValue(item.filter) === groupValue(filter)
        ? 'border-brand bg-brand text-brand-ink' : 'border-line-strong bg-surface text-ink-soft'}`}>{item.label}</Link>)}
  </nav>;
}
