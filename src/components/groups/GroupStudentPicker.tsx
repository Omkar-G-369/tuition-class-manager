"use client";

import { useRef, useState } from "react";
import { UserPlus } from "lucide-react";
import {
  assignStudentsToGroup,
  loadGroupBatches,
  loadGroupBatchStudents,
} from "@/actions/group-actions";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { SubmitButton } from "@/components/ui/SubmitButton";

type Batch = { id: string; name: string };
type Student = { id: string; display_name: string; group_id: string | null };
type Labels = {
  add: string;
  title: string;
  choose: string;
  none: string;
  save: string;
  saving: string;
  close: string;
  loading: string;
  error: string;
};

export function GroupStudentPicker({
  groupId,
  labels,
}: {
  groupId: string;
  labels: Labels;
}) {
  const [open, setOpen] = useState(false);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [batchId, setBatchId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const request = useRef(0);

  async function openPicker() {
    const current = ++request.current;
    setOpen(true);
    setBatchId("");
    setStudents([]);
    setBatches([]);
    setError(false);
    setLoading(true);
    try {
      const result = await loadGroupBatches();
      if (current === request.current) setBatches(result);
    } catch {
      if (current === request.current) setError(true);
    } finally {
      if (current === request.current) setLoading(false);
    }
  }

  async function selectBatch(id: string) {
    const current = ++request.current;
    setBatchId(id);
    setStudents([]);
    setError(false);
    setLoading(!!id);
    if (!id) return;
    try {
      const result = await loadGroupBatchStudents(id);
      if (current === request.current) setStudents(result);
    } catch {
      if (current === request.current) setError(true);
    } finally {
      if (current === request.current) setLoading(false);
    }
  }

  function closePicker() {
    ++request.current;
    setOpen(false);
  }

  return (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={openPicker}>
        <UserPlus className="size-4" aria-hidden="true" />
        {labels.add}
      </Button>
      <Modal
        open={open}
        onClose={closePicker}
        title={labels.title}
        closeLabel={labels.close}
      >
        <div className="space-y-4">
          <label className="block text-sm font-semibold text-ink">
            {labels.choose}
            <select
              className="field-control focus-ring mt-1"
              value={batchId}
              onChange={(event) => selectBatch(event.target.value)}
              disabled={loading && !batches.length}
            >
              <option value="">{labels.choose}</option>
              {batches.map((batch) => (
                <option key={batch.id} value={batch.id}>
                  {batch.name}
                </option>
              ))}
            </select>
          </label>
          {loading && (
            <p role="status" className="text-sm text-ink-soft">
              {labels.loading}
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger">
              {labels.error}
            </p>
          )}
          {!loading && !error && batchId && !students.length && (
            <p className="text-sm text-ink-soft">{labels.none}</p>
          )}
          {!loading && !error && students.length > 0 && (
            <form
              key={batchId}
              action={assignStudentsToGroup}
              className="space-y-3"
            >
              <input type="hidden" name="groupId" value={groupId} />
              <input type="hidden" name="batchId" value={batchId} />
              <div className="max-h-[45vh] space-y-2 overflow-y-auto pr-1">
                {students.map((student) => (
                  <label
                    key={student.id}
                    className="flex min-h-12 items-center gap-3 rounded-xl border border-line bg-field px-3 py-2 text-sm text-ink"
                  >
                    <input
                      type="checkbox"
                      name="studentId"
                      value={student.id}
                      defaultChecked={student.group_id === groupId}
                      className="size-4 accent-brand"
                    />
                    {student.display_name}
                  </label>
                ))}
              </div>
              <SubmitButton label={labels.save} pendingLabel={labels.saving} />
            </form>
          )}
        </div>
      </Modal>
    </>
  );
}
