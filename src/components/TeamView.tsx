'use client';

import { useId, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Mail, Plus, UsersRound, UserRound } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { InviteStatus } from '@/lib/team/invite-status';
import { Button } from '@/components/ui/Button';

export function TeamView({ teachers, requests, pagination, revokeInvite }: {
  teachers: { id: string; joined: string; name: string | null; phone: string | null; email: string | null; number: number }[];
  requests: { id: string; email: string; status: InviteStatus }[];
  pagination: ReactNode;
  revokeInvite: (formData: FormData) => Promise<void>;
}) {
  const t = useTranslations('Team');
  const [tab, setTab] = useState<'teachers' | 'requests'>('teachers');
  const id = useId();
  const tabs = ['teachers', 'requests'] as const;
  return (
    <div className="flex flex-col gap-5">
      <section className="hero-panel flex flex-col gap-5 p-5 sm:p-7">
        <div className="relative z-10 flex items-center gap-4">
          <span className="relative z-10 inline-flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand text-brand-ink">
            <UsersRound className="size-7" aria-hidden="true" />
          </span>
          <div className="relative z-10 min-w-0">
            <h2 className="text-2xl font-bold tracking-tight text-ink">{t('moreLink')}</h2>
            <p className="text-sm text-ink-soft">{t('teamSummary')}</p>
          </div>
        </div>
        <div className="relative z-10 border-t border-brand/20 pt-4">
          <Button href="/app/team/invite">
            <Plus className="size-5" aria-hidden="true" />{t('inviteButton')}
          </Button>
        </div>
      </section>
      <div role="tablist" aria-label={t('title')} className="grid grid-cols-2 gap-1 rounded-2xl border border-line bg-field p-1">
        {tabs.map(key => {
          const Icon = key === 'teachers' ? UsersRound : Mail;
          return <button key={key} id={`${id}-${key}`} type="button" role="tab"
            aria-selected={tab === key} aria-controls={`${id}-panel`} tabIndex={tab === key ? 0 : -1}
            onClick={() => setTab(key)}
            onKeyDown={event => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
              event.preventDefault();
              const next = event.key === 'Home' ? 'teachers' : event.key === 'End' ? 'requests' : key === 'teachers' ? 'requests' : 'teachers';
              setTab(next);
              document.getElementById(`${id}-${next}`)?.focus();
            }}
            className={`focus-ring flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 py-2 transition-colors motion-reduce:transition-none ${tab === key ? 'bg-surface font-bold text-brand shadow-sm' : 'font-medium text-ink-soft'}`}>
            <Icon className="size-5 shrink-0" aria-hidden="true" />
            {t(key === 'teachers' ? 'teachersTab' : 'requestsTab')}
          </button>;
        })}
      </div>
      <section role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${tab}`} className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="type-section text-ink">{t(tab === 'teachers' ? 'teachersTab' : 'requestsTab')}</h2>
          <span className="rounded-full border border-line bg-surface px-3 py-1 text-sm font-semibold text-ink-soft">
            {tab === 'teachers' ? teachers.length : requests.length}
          </span>
        </div>
        {tab === 'teachers' ? teachers.length === 0
          ? <EmptyState icon={<UsersRound className="size-6" aria-hidden="true" />} message={t('noTeachers')} />
          : teachers.map(teacher => <Card key={teacher.id} className="flex items-center gap-4">
            <span className="icon-tile"><UserRound className="size-6" aria-hidden="true" /></span>
            <div className="min-w-0 flex-1">
              <Link href={`/app/team/${teacher.id}`} className="focus-ring font-semibold text-brand">
                {teacher.name || t('teacherN', { n: teacher.number })}
              </Link>
              {!teacher.name && <p className="text-sm text-ink-soft">{t('profileMissing')}</p>}
              <p className="text-sm text-ink-soft">{t('joinedOn', { date: teacher.joined })}</p>
              {teacher.email && <p className="break-all text-sm text-ink-soft">{teacher.email}</p>}
              {teacher.phone && <a href={`tel:${teacher.phone.replace(/[^+0-9]/g, '')}`} className="focus-ring text-sm font-semibold text-brand">{t('call')} · {teacher.phone}</a>}
            </div>
          </Card>)
          : requests.length === 0
            ? <EmptyState icon={<Mail className="size-6" aria-hidden="true" />} message={t('noInvites')} />
            : requests.map(request => <Card key={request.id} className="flex flex-wrap items-center gap-4">
              <span className="icon-tile"><Mail className="size-6" aria-hidden="true" /></span>
              <div className="min-w-0 flex-1 break-all font-semibold text-ink">{request.email}</div>
              <StatusBadge tone={request.status === 'pending' ? 'warning' : request.status === 'joined' ? 'success' : 'neutral'}
                label={t(`status.${request.status}`)} />
              {request.status === 'pending' && <form action={revokeInvite} className="w-full border-t border-line pt-2">
                <input type="hidden" name="inviteId" value={request.id} />
                <button type="submit" className="tap focus-ring rounded-xl px-3 py-2 text-sm font-semibold text-danger">{t('cancelInvite')}</button>
              </form>}
            </Card>)}
        {tab === 'teachers' && pagination}
      </section>
    </div>
  );
}
