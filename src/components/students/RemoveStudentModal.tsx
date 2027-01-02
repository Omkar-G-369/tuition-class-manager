'use client';

import { useState } from 'react';
import { useFormStatus } from 'react-dom';
import { Trash2, TriangleAlert } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FieldError } from '@/components/ui/FieldError';

function RemoveControls({ confirmed, cancel, remove, removing, onCancel }: {
  confirmed: boolean; cancel: string; remove: string; removing: string; onCancel: () => void;
}) {
  const { pending } = useFormStatus();
  return (
    <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
      <Button variant="secondary" onClick={onCancel} disabled={pending}>{cancel}</Button>
      <Button type="submit" variant="danger" disabled={!confirmed || pending}>
        <Trash2 className="size-5" aria-hidden="true" />{pending ? removing : remove}
      </Button>
    </div>
  );
}

export function RemoveStudentModal({ studentName, id, labels, removeStudent, error }: {
  studentName: string;
  id: string;
  labels: { remove: string; title: string; description: string; confirmCheck: string; cancel: string; close: string; removing: string };
  removeStudent: (formData: FormData) => Promise<void>;
  error?: string;
}) {
  const [open, setOpen] = useState(Boolean(error));
  const [confirmed, setConfirmed] = useState(false);
  const close = () => { setOpen(false); setConfirmed(false); };

  return (
    <>
      <Button variant="danger" onClick={() => { setConfirmed(false); setOpen(true); }}>
        <Trash2 className="size-5" aria-hidden="true" />{labels.remove}
      </Button>
      <Modal open={open} onClose={close} title={labels.title} closeLabel={labels.close}>
        <form action={removeStudent} className="flex flex-col gap-4">
          <input type="hidden" name="id" value={id} />
          <div className="flex items-start gap-3 rounded-2xl border border-danger/30 bg-danger-tint p-4">
            <TriangleAlert className="mt-0.5 size-6 shrink-0 text-danger" aria-hidden="true" />
            <div className="min-w-0">
              <p className="break-words font-semibold text-ink">{studentName}</p>
              <p className="mt-1 text-sm text-ink-soft">{labels.description}</p>
            </div>
          </div>
          {error && <FieldError id="remove-student-error" message={error} />}
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-field p-3">
            <input type="checkbox" name="confirm" value="yes" required checked={confirmed}
              onChange={event => setConfirmed(event.target.checked)}
              className="focus-ring mt-1 size-5 shrink-0 accent-brand" />
            <span className="text-sm font-medium text-ink">{labels.confirmCheck}</span>
          </label>
          <RemoveControls confirmed={confirmed} cancel={labels.cancel} remove={labels.remove}
            removing={labels.removing} onCancel={close} />
        </form>
      </Modal>
    </>
  );
}
