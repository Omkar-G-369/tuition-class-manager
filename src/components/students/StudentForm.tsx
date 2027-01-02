'use client'

import { useActionState, useState } from "react";
import type { ChangeEvent } from "react";
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { FieldError } from '@/components/ui/FieldError';
import { Banner } from '@/components/ui/Banner';
import {
  EMPTY_STUDENT_FORM,
  type StudentFormState,
  type StudentFormValues,
} from "@/lib/students/student-form-state";

export type StudentFormLabels = {
  name: string;
  parentName: string;
  parentPhone: string;
  batch: string;
  noBatch: string;
  group: string;
  noGroup: string;
  optional: string;
  consent: string;
  submit: string;
  addAnyway: string;
  duplicateTitle: string;
  duplicateHelp: string;
  saving: string;
  errors: Record<string, string>;
};

export function StudentForm({
  action,
  batches,
  groups,
  labels,
  title,
  initialValues,
}: {
  action: (
    previous: StudentFormState,
    formData: FormData,
  ) => Promise<StudentFormState>;
  batches: { id: string; name: string }[];
  groups: { id: string; name: string }[];
  labels: StudentFormLabels;
  title?: string;
  initialValues?: StudentFormValues;
}) {
  const [state, formAction, pending] = useActionState(
    action,
    initialValues ? { ...EMPTY_STUDENT_FORM, values: initialValues } : EMPTY_STUDENT_FORM,
  );
  const [consent, setConsent] = useState(false);
  // Keep the editable fields independent of action state. React resets
  // uncontrolled form fields after an action completes.
  const [values, setValues] = useState<StudentFormValues>(
    () => initialValues ?? EMPTY_STUDENT_FORM.values,
  );
  const changeField = (field: keyof StudentFormValues) => (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const value = event.target.value;
    setValues(previous => ({ ...previous, [field]: value }));
  };
  const message = state.error
    ? (labels.errors[state.error] ?? labels.errors.unknown)
    : null;
  const hasDuplicate = state.duplicateNames.length > 0
    && values.name === state.values.name
    && values.parentPhone === state.values.parentPhone;
  const changed = !initialValues || Object.keys(initialValues).some(key => {
    const field = key as keyof StudentFormValues;
    return (values[field] ?? '') !== (initialValues[field] ?? '');
  });
  const field = "field-control focus-ring text-base text-ink";

  return (
    <form action={formAction} className="surface-card flex flex-col gap-5 p-5 sm:p-7">
      {title && <h2 className="type-section border-b border-line pb-4 text-ink">{title}</h2>}
      {message && (
        <FieldError id="form-error" message={message} occurrence={state} />
      )}

      {hasDuplicate && (
        <Banner tone="warning">
        <div className="flex flex-col gap-2">
          <p className="text-base font-semibold">{labels.duplicateTitle}</p>
          <ul className="list-disc ps-5 text-base">
            {state.duplicateNames.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
          <p className="text-base text-ink-soft">{labels.duplicateHelp}</p>
        </div></Banner>
      )}

      <div className="flex flex-col gap-2">
        <label htmlFor="name" className="text-base font-semibold">
          {labels.name}
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          maxLength={120}
          autoComplete="off"
          value={values.name}
          onChange={changeField("name")}
          aria-describedby={message ? "form-error" : undefined}
          className={field}
        />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="parentName" className="text-base font-semibold">
          {labels.parentName}{" "}
          <span className="font-normal text-ink-soft">({labels.optional})</span>
        </label>
        <input
          id="parentName"
          name="parentName"
          type="text"
          maxLength={120}
          autoComplete="off"
          value={values.parentName}
          onChange={changeField("parentName")}
          className={field}
        />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="parentPhone" className="text-base font-semibold">
          {labels.parentPhone}{" "}
          <span className="font-normal text-ink-soft">({labels.optional})</span>
        </label>
        <input
          id="parentPhone"
          name="parentPhone"
          type="tel"
          inputMode="tel"
          maxLength={20}
          autoComplete="off"
          value={values.parentPhone}
          onChange={changeField("parentPhone")}
          className={field}
        />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="batchId" className="text-base font-semibold">
          {labels.batch}{" "}
          <span className="font-normal text-ink-soft">({labels.optional})</span>
        </label>
        <select
          id="batchId"
          name="batchId"
          value={values.batchId}
          onChange={changeField("batchId")}
          className={field}
        >
          <option value="">{labels.noBatch}</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="groupId" className="text-base font-semibold">{labels.group}</label>
        <select id="groupId" name="groupId" value={values.groupId ?? ''} onChange={changeField('groupId')} className={field}>
          <option value="">{labels.noGroup}</option>
          {groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
        </select>
      </div>

      <label className="flex items-start gap-3 text-base">
        <Checkbox
          name="consent"
          required
          checked={consent}
          onChange={event => setConsent(event.target.checked)}
          className="mt-1"
        />
        <span>{labels.consent}</span>
      </label>

      {hasDuplicate ? (
        <Button
          type="submit"
          name="confirmDuplicate"
          value="true"
          loading={pending}
          disabled={!changed || !consent}
        >
          {pending ? labels.saving : labels.addAnyway}
        </Button>
      ) : (
        <Button
          type="submit"
          loading={pending}
          disabled={!changed || !consent}
        >
          {pending ? labels.saving : labels.submit}
        </Button>
      )}
    </form>
  );
}
