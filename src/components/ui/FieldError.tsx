import { CircleAlert } from 'lucide-react';

// Connect the error id to its field with aria-describedby.
export function FieldError({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} role="alert" className="flex items-start gap-2 rounded-xl bg-danger-tint p-3 text-sm font-medium text-danger">
      <CircleAlert className="mt-0.5 size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span className="break-words">{message}</span>
    </p>
  );
}
