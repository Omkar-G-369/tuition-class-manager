'use client';

import { useMemo, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { assignStudentsToGroup } from '@/actions/group-actions';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { SubmitButton } from '@/components/ui/SubmitButton';

type Student = { id: string; display_name: string; batch_id: string | null; group_id: string | null };
export function GroupStudentPicker({ groupId, batches, students, labels }: { groupId: string; batches: {id:string;name:string}[]; students: Student[]; labels: {add:string; title:string; choose:string; none:string; save:string; saving:string; close:string} }) {
  const [open, setOpen] = useState(false);
  const [batchId, setBatchId] = useState('');
  const visible = useMemo(() => students.filter(student => student.batch_id === batchId), [students, batchId]);
  return <>
    <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}><UserPlus className="size-4" aria-hidden="true" />{labels.add}</Button>
    <Modal open={open} onClose={() => setOpen(false)} title={labels.title} closeLabel={labels.close}>
      <div className="space-y-4">
        <label className="block text-sm font-semibold text-ink">{labels.choose}
          <select className="field-control focus-ring mt-1" value={batchId} onChange={event => setBatchId(event.target.value)}>
            <option value="">{labels.choose}</option>{batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}
          </select>
        </label>
        {!batchId ? null : !visible.length ? <p className="text-sm text-ink-soft">{labels.none}</p> : <form action={assignStudentsToGroup} className="space-y-3">
          <input type="hidden" name="groupId" value={groupId}/><input type="hidden" name="batchId" value={batchId}/>
          <div className="max-h-[45vh] space-y-2 overflow-y-auto pr-1">{visible.map(student => <label key={student.id} className="flex min-h-12 items-center gap-3 rounded-xl border border-line bg-field px-3 py-2 text-sm text-ink">
            <input type="checkbox" name="studentId" value={student.id} defaultChecked={student.group_id === groupId} className="size-4 accent-brand"/>{student.display_name}
          </label>)}</div>
          <SubmitButton label={labels.save} pendingLabel={labels.saving}/>
        </form>}
      </div>
    </Modal>
  </>;
}
