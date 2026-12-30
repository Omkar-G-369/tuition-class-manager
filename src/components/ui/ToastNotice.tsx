"use client";

import { useEffect, useId, useRef } from "react";
import { useToast, type ToastTone } from "./ToastProvider";

// Converts a message from a server page or form result into a notification.
export function ToastNotice({
  message,
  tone,
  id,
  occurrence,
}: {
  message: string;
  tone: ToastTone;
  id?: string;
  occurrence?: unknown;
}) {
  const { notify } = useToast();
  const toastId = useId();
  const anchor = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!message) return;
    notify({
      id: toastId,
      message,
      tone,
      target: anchor.current?.closest("dialog"),
    });
  }, [message, tone, toastId, notify, occurrence]);
  return (
    <span ref={anchor} id={id} className="sr-only">
      {message}
    </span>
  );
}
