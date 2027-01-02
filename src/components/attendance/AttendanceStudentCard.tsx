'use client';

import { useState } from 'react';
import { CalendarDays, Check, Clock, X } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';

export const attendanceStatuses = ['present', 'absent', 'late', 'leave'] as const;
export type AttendanceStatus = typeof attendanceStatuses[number];
const icons = { present: Check, absent: X, late: Clock, leave: CalendarDays };
const selectedStyles: Record<AttendanceStatus, string> = {
  present: 'border-success/40 bg-success-tint text-success',
  absent: 'border-danger/40 bg-danger-tint text-danger',
  late: 'border-warning/40 bg-warning-tint text-warning',
  leave: 'border-info/40 bg-info-tint text-info',
};

export function AttendanceStudentCard({ id, name, initial, labels, value, onChange, fieldName }: {
  id: string; name: string; initial: string | null;
  labels: Record<AttendanceStatus, string> & { unmarked: string };
  value?: string; onChange?: (status: AttendanceStatus) => void; fieldName?: string;
}) {
  const [localStatus, setLocalStatus] = useState<AttendanceStatus | ''>(() => attendanceStatuses.find(s => s === initial) ?? '');
  const status = value ?? localStatus;
  const update = (next: AttendanceStatus) => {
    if (value === undefined) setLocalStatus(next);
    onChange?.(next);
  };
  return <fieldset className="surface-card grid min-w-0 gap-3 p-3 sm:p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:items-center">
    <legend className="sr-only">{name}</legend>
    <input type="hidden" name="studentId" value={id} />
    <input type="hidden" name={fieldName ?? `status:${id}`} value={status} />
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={name} size="md" />
      <div className="min-w-0">
        <p className="break-words font-semibold leading-snug text-ink">{name}</p>
        {!status && <p className="text-xs text-ink-soft">{labels.unmarked}</p>}
      </div>
    </div>
    <div className="@container grid min-w-0 grid-cols-4 gap-1 rounded-2xl bg-field p-1">
      {attendanceStatuses.map(item => {
        const Icon = icons[item];
        const active = status === item;
        return <button key={item} type="button" aria-pressed={active} onClick={() => update(item)}
          className={`focus-ring scroll-mt-36 scroll-mb-40 flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border px-0.5 py-1 text-center text-xs leading-normal transition-colors motion-reduce:transition-none @min-[26rem]:flex-row @min-[26rem]:gap-1.5 ${active
            ? selectedStyles[item] + ' font-semibold' : 'border-transparent text-ink-soft hover:bg-surface'}`}>
          <Icon className="size-4 shrink-0" strokeWidth={active ? 2.5 : 2} aria-hidden="true" />
          <span className="min-w-0 break-words">{labels[item]}</span>
        </button>;
      })}
    </div>
  </fieldset>;
}
