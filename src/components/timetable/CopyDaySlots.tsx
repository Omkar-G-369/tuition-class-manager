'use client';

import { useState } from 'react';
import { Copy } from 'lucide-react';
import { copyDaySlots } from '@/actions/timetable-actions';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

type DayOption = { value: number; label: string };

export function CopyDaySlots({
  batchId,
  targetDay,
  targetLabel,
  sources,
  labels,
}: {
  batchId: string;
  targetDay: number;
  targetLabel: string;
  sources: DayOption[];
  labels: { button: string; from: string; copyTo: string; close: string };
}) {
  const [sourceDay, setSourceDay] = useState(sources[0]?.value ?? 0);
  const [open, setOpen] = useState(false);
  if (!sources.length) return null;

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Copy className="size-4" aria-hidden="true" />
        {labels.button}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={labels.button} closeLabel={labels.close}>
        <form action={copyDaySlots} className="space-y-5">
          <input type="hidden" name="batchId" value={batchId} />
          <input type="hidden" name="targetDay" value={targetDay} />
          <p className="text-sm font-medium text-ink">{labels.from}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {sources.map((source) => (
              <label key={source.value} className="cursor-pointer">
                <input
                  className="peer sr-only"
                  type="radio"
                  name="sourceDay"
                  value={source.value}
                  checked={sourceDay === source.value}
                  onChange={() => setSourceDay(source.value)}
                />
                <span className="focus-ring flex min-h-11 items-center justify-center rounded-xl border border-line bg-bg px-3 py-2 text-sm text-ink-soft transition peer-checked:border-brand peer-checked:bg-brand-tint peer-checked:font-semibold peer-checked:text-brand">
                  {source.label}
                </span>
              </label>
            ))}
          </div>
          <Button type="submit" className="w-full">
            <Copy className="size-4" aria-hidden="true" />
            {labels.copyTo} {targetLabel}
          </Button>
        </form>
      </Modal>
    </>
  );
}
