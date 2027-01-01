"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
export function SubjectArchiveForm({
  id,
  action,
  label,
  confirmLabel,
}: {
  id: string;
  action: (data: FormData) => void | Promise<void>;
  label: string;
  confirmLabel: string;
}) {
  const [confirmed, setConfirmed] = useState(false);
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!confirmed) {
          event.preventDefault();
          if (window.confirm(confirmLabel)) setConfirmed(true);
        }
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="ghost" size="sm">
        {label}
      </Button>
    </form>
  );
}
