'use client';

import { useState } from 'react';
import { Check, CheckCheck, Clock, Minus, UserRound, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useFormStatus } from 'react-dom';
import { useTranslations } from 'next-intl';
import { ClipboardCheck, Save } from 'lucide-react';

const statuses = ['present', 'absent', 'late', 'leave'] as const;
type Status = typeof statuses[number];
const icons = { present: Check, absent: X, late: Clock, leave: Minus };
const selectedClasses: Record<Status, string> = {
  present: 'border-success bg-success-tint text-success',
  absent: 'border-danger bg-danger-tint text-danger',
  late: 'border-warning bg-warning-tint text-warning',
  leave: 'border-brand bg-brand-tint text-brand',
};

function SaveButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return <Button type="submit" disabled={pending} className="w-full"><Save className="size-5" aria-hidden="true" />{label}</Button>;
}

export function AttendanceSheetForm({ students, batchId, date, group, action, labels }: {
  students: { id: string; name: string; status: string }[];
  batchId: string; date: string; group: string;
  action: (data: FormData) => Promise<void>;
  labels: Record<Status | 'presentAll' | 'unmarked' | 'save', string>;
}) {
  const [marks, setMarks] = useState<Record<string, string>>(
    () => Object.fromEntries(students.map(s => [s.id, s.status])),
  );
  const t = useTranslations('AttendanceSheet');
  const marked = students.filter(student => Boolean(marks[student.id])).length;
  return <form action={action} className="flex flex-col gap-4">
    <input type="hidden" name="batchId" value={batchId} />
    <input type="hidden" name="date" value={date} />
    <input type="hidden" name="group" value={group} />
    <section className="surface-card flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <span className="icon-tile"><ClipboardCheck className="size-6" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-ink" aria-live="polite">{t('marked', { marked, total: students.length })}</p>
          <progress value={marked} max={students.length || 1} aria-label={t('marked', { marked, total: students.length })}
            className="h-2 w-full accent-brand" />
        </div>
      </div>
      <button type="button" onClick={() => setMarks(Object.fromEntries(students.map(s => [s.id, 'present'])))}
        className="tap focus-ring flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 font-semibold text-brand-ink">
        <CheckCheck className="size-5" aria-hidden="true" />{labels.presentAll}
      </button>
    </section>
    {students.map(student => <fieldset key={student.id} className="surface-card flex min-w-0 flex-col gap-3 p-4 sm:p-5">
      <input type="hidden" name="studentId" value={student.id} />
      <input type="hidden" name={`status:${student.id}`} value={marks[student.id] ?? ''} />
      <legend className="sr-only">{student.name}</legend>
      <div className="flex items-center gap-3">
        <span className="icon-tile size-12 rounded-2xl"><UserRound className="size-6" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-lg font-bold leading-snug text-ink">{student.name}</p>
          {!marks[student.id] && <p className="text-sm text-ink-soft">{labels.unmarked}</p>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-line pt-3 sm:grid-cols-4">
        {statuses.map(status => {
          const Icon = icons[status];
          const selected = marks[student.id] === status;
          return <button key={status} type="button" aria-pressed={selected}
            onClick={() => setMarks(previous => ({ ...previous, [student.id]: status }))}
            className={`tap focus-ring flex min-h-12 items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-sm font-semibold transition-colors motion-reduce:transition-none ${selected ? selectedClasses[status] : 'border-line bg-field text-ink-soft'}`}>
            <Icon className="size-4 shrink-0" aria-hidden="true" />{labels[status]}
          </button>;
        })}
      </div>
    </fieldset>)}
    <SaveButton label={labels.save} />
  </form>;
}
