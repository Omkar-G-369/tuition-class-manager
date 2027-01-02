'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCheck, Save } from 'lucide-react';
import { useFormStatus } from 'react-dom';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { AttendanceStudentCard, attendanceStatuses, type AttendanceStatus } from '@/components/attendance/AttendanceStudentCard';

const tones: Record<AttendanceStatus | 'unmarked', string> = {
  present: 'text-success', absent: 'text-danger', late: 'text-warning', leave: 'text-info', unmarked: 'text-ink-soft',
};

function SaveButton({ label, changed }: { label: string; changed: boolean }) {
  const { pending } = useFormStatus();
  const common = useTranslations('Common');
  return <Button type="submit" size="sm" loading={pending} disabled={!changed} className="min-h-12 max-w-full gap-1.5 px-3">
    {!pending && <Save className="size-5" strokeWidth={2} aria-hidden="true" />}
    {pending ? common('saving') : label}
  </Button>;
}

export function AttendanceSheetForm({ students, batchId, sessionId, date, group, action, labels }: {
  students: { id: string; name: string; status: string }[];
  batchId: string; sessionId: string; date: string; group: string;
  action: (data: FormData) => Promise<void>;
  labels: Record<AttendanceStatus | 'presentAll' | 'unmarked' | 'save', string>;
}) {
  const [marks, setMarks] = useState<Record<string, string>>(
    () => Object.fromEntries(students.map(s => [s.id, s.status || 'present'])),
  );
  const [touched, setTouched] = useState(false);
  const changed = touched && students.some(s => marks[s.id] !== (s.status || ''));
  const start = useRef<HTMLSpanElement>(null);
  const [showStickySave, setShowStickySave] = useState(false);
  useEffect(() => {
    const marker = start.current;
    if (!marker || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      setShowStickySave(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(marker);
    return () => observer.disconnect();
  }, []);
  const t = useTranslations('AttendanceSheet');
  const counts = Object.fromEntries(attendanceStatuses.map(status => [
    status, students.filter(s => marks[s.id] === status).length,
  ])) as Record<AttendanceStatus, number>;
  const marked = students.filter(s => Boolean(marks[s.id])).length;
  const summary = [...attendanceStatuses, 'unmarked' as const];

  return <form action={action} className="relative flex flex-col gap-3">
    <span ref={start} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 size-px" />
    <input type="hidden" name="batchId" value={batchId} />
    <input type="hidden" name="sessionId" value={sessionId} />
    <input type="hidden" name="date" value={date} />
    <input type="hidden" name="group" value={group} />
    <section className="sticky top-[env(safe-area-inset-top)] z-20 flex flex-col gap-2 rounded-2xl border border-line bg-surface p-3 shadow-card sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink" aria-live="polite">{t('marked', { marked, total: students.length })}</p>
        <Button type="button" size="sm" variant="secondary"
          disabled={students.every(s => s.status === 'present') && !changed}
          onClick={() => { setTouched(true); setMarks(Object.fromEntries(students.map(s => [s.id, 'present']))); }}>
          <CheckCheck className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />{labels.presentAll}
        </Button>
      </div>
      <div className="grid grid-cols-5 divide-x divide-line rounded-xl bg-field py-2">
        {summary.map(status => <div key={status} className="flex min-w-0 flex-col items-center gap-0.5 px-0.5 text-center">
          <span className={`text-lg font-bold leading-none tabular-nums ${tones[status]}`}>
            {status === 'unmarked' ? students.length - marked : counts[status]}
          </span>
          <span className="break-words text-xs leading-snug text-ink-soft">{labels[status]}</span>
        </div>)}
      </div>
    </section>
    <div className="flex flex-col gap-2">
      {students.map(student => <AttendanceStudentCard key={student.id} id={student.id} name={student.name}
        initial={student.status} value={marks[student.id] ?? ''} fieldName={'status_' + student.id}
        labels={labels} onChange={status => { setTouched(true); setMarks(previous => ({ ...previous, [student.id]: status })); }} />)}
    </div>
    <div className={`${showStickySave ? 'sticky bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30' : ''} grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-2xl border border-line bg-surface p-2 sm:p-3 shadow-card`}>
      <span className="min-w-0 break-words text-xs font-semibold text-ink sm:text-sm">{t('marked', { marked, total: students.length })}</span>
      <SaveButton label={labels.save} changed={changed} />
    </div>
  </form>;
}
