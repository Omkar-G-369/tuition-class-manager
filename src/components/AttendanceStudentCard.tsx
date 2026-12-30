'use client';

import { useState } from 'react';
import { CalendarDays, Check, Clock, UserRound, X } from 'lucide-react';

const statuses = ['present', 'absent', 'late', 'leave'] as const;
type Status = typeof statuses[number];
const icons = { present: Check, absent: X, late: Clock, leave: CalendarDays };
const selectedStyles: Record<Status, string> = {
  present: 'border-success bg-success-tint text-success',
  absent: 'border-danger bg-danger-tint text-danger',
  late: 'border-warning bg-warning-tint text-warning',
  leave: 'border-brand bg-brand-tint text-brand',
};

export function AttendanceStudentCard({ id, name, initial, labels }: {
  id: string; name: string; initial: string | null;
  labels: Record<Status, string> & { unmarked: string };
}) {
  const [status, setStatus] = useState<Status | ''>(() => statuses.find(s => s === initial) ?? '');
  return (
    <fieldset className="surface-card flex min-w-0 flex-col gap-4 p-4 sm:p-5">
      <legend className="sr-only">{name}</legend>
      <input type="hidden" name="studentId" value={id} />
      <input type="hidden" name={`status:${id}`} value={status} />
      <div className="flex min-w-0 items-center gap-3">
        <span className="icon-tile size-12 rounded-2xl"><UserRound className="size-6" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-lg font-bold leading-snug text-ink">{name}</p>
          {!status && <p className="text-sm text-ink-soft">{labels.unmarked}</p>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-line pt-3 sm:grid-cols-4">
        {statuses.map(value => {
          const Icon = icons[value];
          const active = status === value;
          return <button key={value} type="button" aria-pressed={active} onClick={() => setStatus(value)}
            className={`tap focus-ring flex min-h-12 items-center justify-center gap-2 rounded-xl border px-2 py-2 text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none ${active
              ? selectedStyles[value] : 'border-line-strong bg-field text-ink-soft hover:bg-surface'}`}>
            <Icon className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span className="break-words">{labels[value]}</span>
          </button>;
        })}
      </div>
    </fieldset>
  );
}
