'use client';

import { useRef, type FormEvent, type ReactNode } from 'react';

// Before signing out, try to remove THIS device from the server, so a phone that was signed out
// (or handed to someone else) stops receiving notifications meant for the previous person.
// It is best effort with a short limit: sign-out must never be blocked by it.
// (If it fails, the database still reassigns the device to the next person who signs in here.)
async function forgetThisDevice(remove: (endpoint: unknown) => Promise<unknown>): Promise<void> {
  try {
    if (!('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.getRegistration('/app');
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    await remove(sub.endpoint);
    await sub.unsubscribe();
  } catch {
    // ignore: signing out matters more
  }
}

export function PushSignOutForm({ action, remove, className, children }: {
  action: (formData: FormData) => void | Promise<void>;
  remove: (endpoint: unknown) => Promise<unknown>;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const cleaned = useRef(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    if (cleaned.current) return; // second pass: let the real submit go
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const limit = new Promise<void>((resolve) => setTimeout(resolve, 3000));
    void Promise.race([forgetThisDevice(remove), limit]).then(() => {
      cleaned.current = true;
      // requestSubmit(submitter) keeps which button was pressed (scope = local or global)
      if (submitter) ref.current?.requestSubmit(submitter); else ref.current?.requestSubmit();
    });
  }

  return <form ref={ref} action={action} onSubmit={onSubmit} className={className}>{children}</form>;
}
