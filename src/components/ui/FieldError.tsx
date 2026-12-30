import { ToastNotice } from './ToastNotice';

// Connect the error id to its field with aria-describedby.
export function FieldError({ id, message, occurrence }: { id: string; message: string; occurrence?: unknown }) {
  return <ToastNotice id={id} message={message} tone="error" occurrence={occurrence} />;
}
