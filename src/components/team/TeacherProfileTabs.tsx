'use client';

import { useId, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { BookOpen, ContactRound, Trash2, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

export function TeacherProfileTabs({ details, assignments, name, userId, removeAction, initialTab }: {
  details: ReactNode; assignments: ReactNode; name: string; userId: string;
  removeAction?: (data: FormData) => Promise<void>;
  initialTab: 'details' | 'batches';
}) {
  const t = useTranslations('Team');
  const router = useRouter();
  const [tab, setTab] = useState<'details' | 'batches'>(initialTab);
  const [open, setOpen] = useState(false);
  const id = useId();
  const tabs = ['details', 'batches'] as const;
  function selectTab(next: 'details' | 'batches') {
    setTab(next);
    if (next === 'batches' && initialTab !== 'batches') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'batches');
      router.push(url.pathname + url.search, { scroll: false });
    }
  }
  return <div className="flex flex-col gap-5">
    <div role="tablist" aria-label={t('teacherProfile')} className="grid grid-cols-2 gap-1 rounded-2xl border border-line bg-field p-1">
      {tabs.map(key => {
        const Icon = key === 'details' ? ContactRound : BookOpen;
        return <button key={key} id={`${id}-${key}`} type="button" role="tab" aria-selected={tab === key}
          aria-controls={`${id}-panel-${key}`} tabIndex={tab === key ? 0 : -1} onClick={() => selectTab(key)}
          onKeyDown={event => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const next = event.key === 'Home' ? 'details' : event.key === 'End' ? 'batches' : key === 'details' ? 'batches' : 'details';
            selectTab(next);
            document.getElementById(`${id}-${next}`)?.focus();
          }}
          className={`focus-ring flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 py-2 text-center text-sm transition-colors motion-reduce:transition-none ${tab === key ? 'bg-surface font-bold text-brand shadow-sm' : 'font-medium text-ink-soft'}`}>
          <Icon className="size-5 shrink-0" aria-hidden="true" />{t(key === 'details' ? 'teacherDetails' : 'assignBatches')}
        </button>;
      })}
    </div>
    {tabs.map(key => <section key={key} role="tabpanel" id={`${id}-panel-${key}`}
      aria-labelledby={`${id}-${key}`} hidden={tab !== key} className={tab === key ? 'flex flex-col gap-4' : 'hidden'}>
      {key === 'details' ? details : assignments}
    </section>)}
    {removeAction && <>
      <div className="border-t border-line pt-4">
        <Button variant="danger" onClick={() => setOpen(true)}><Trash2 className="size-5" aria-hidden="true" />{t('removeTeacher')}</Button>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={t('removeTeacher')} closeLabel={t('cancel')}>
        <form action={removeAction} className="flex flex-col gap-4">
          <input type="hidden" name="userId" value={userId} />
          <div className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger-tint p-4">
            <TriangleAlert className="size-6 shrink-0 text-danger" aria-hidden="true" />
            <p className="break-words font-semibold text-ink">{name}</p>
          </div>
          <p className="text-ink-soft">{t('removeTeacherHelp')}</p>
          <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
            <Button variant="secondary" onClick={() => setOpen(false)}>{t('cancel')}</Button>
            <Button type="submit" variant="danger">{t('removeTeacher')}</Button>
          </div>
        </form>
      </Modal>
    </>}
  </div>;
}
