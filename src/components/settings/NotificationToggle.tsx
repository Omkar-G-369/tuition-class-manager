'use client';

import { useEffect, useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Banner } from '@/components/ui/Banner';
import { Checkbox } from '@/components/ui/Checkbox';
import type { PushPrefs } from '@/lib/push/push-prefs';
import type { PushActionResult } from '@/lib/push/push-action-result';

type Status = 'checking' | 'unsupported' | 'blocked' | 'off' | 'on' | 'busy';
type Labels = {
  title: string; help: string; enable: string; disable: string; on: string; off: string;
  blocked: string; unsupported: string; error: string;
  prefsTitle: string; prefAttendance: string; prefJoined: string; prefAssigned: string; prefsError: string;
};

// The browser wants the public key as bytes, but we have it as base64url text.
function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const padded = base64url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(base64url.length / 4) * 4, '=');
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

// serviceWorker.ready waits forever if no worker was ever registered, so never wait without a limit.
function ready(ms: number): Promise<ServiceWorkerRegistration> {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ]);
}

function sameKey(existing: ArrayBuffer | null | undefined, wanted: Uint8Array): boolean {
  if (!existing) return false;
  const a = new Uint8Array(existing);
  return a.length === wanted.length && a.every((v, i) => v === wanted[i]);
}

export function NotificationToggle({ vapidPublicKey, save, remove, savePrefs, role, initialPrefs, labels }: {
  vapidPublicKey: string;
  save: (subscription: unknown) => Promise<PushActionResult>;
  remove: (endpoint: unknown) => Promise<PushActionResult>;
  savePrefs: (prefs: unknown) => Promise<PushActionResult>;
  role: 'owner' | 'teacher'; // only decides which choices are SHOWN; the database decides who may receive what
  initialPrefs: PushPrefs;
  labels: Labels;
}) {
  const [prefs, setPrefs] = useState<PushPrefs>(initialPrefs);
  const [prefsBusy, setPrefsBusy] = useState(false);
  const [prefsFailed, setPrefsFailed] = useState(false);

  // One tap = one save. All three values are always sent, so a choice that is hidden for this role keeps its value.
  async function changePref(key: keyof PushPrefs, value: boolean) {
    if (prefsBusy) return;
    const before = prefs;
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    setPrefsBusy(true);
    setPrefsFailed(false);
    try {
      const result = await savePrefs(next);
      if (!result.ok) throw new Error('prefs');
    } catch {
      setPrefs(before); // show the truth: the server did not save it
      setPrefsFailed(true);
    } finally {
      setPrefsBusy(false);
    }
  }

  const [status, setStatus] = useState<Status>('checking');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      // Safari in a normal tab (not installed to the home screen) has no push support at all.
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        if (live) setStatus('unsupported');
        return;
      }
      if (Notification.permission === 'denied') { if (live) setStatus('blocked'); return; }
      try {
        const sub = await (await ready(4000)).pushManager.getSubscription();
        if (live) setStatus(sub && Notification.permission === 'granted' ? 'on' : 'off');
      } catch {
        if (live) setStatus('off');
      }
    })();
    return () => { live = false; };
  }, []);

  async function enable() {
    setFailed(false);
    setStatus('busy');
    try {
      // Must run straight from the tap: browsers refuse the permission question otherwise.
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') { setStatus(permission === 'denied' ? 'blocked' : 'off'); return; }
      const reg = await ready(5000);
      const wanted = keyBytes(vapidPublicKey);
      let sub = await reg.pushManager.getSubscription();
      // a subscription made with a different server key can never receive our messages: start again
      if (sub && !sameKey(sub.options.applicationServerKey, wanted)) { await sub.unsubscribe(); sub = null; }
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: wanted });
      const result = await save(sub.toJSON());
      if (!result.ok) { await sub.unsubscribe().catch(() => undefined); throw new Error('save'); }
      setStatus('on');
    } catch {
      setFailed(true);
      setStatus('off');
    }
  }

  async function disable() {
    setFailed(false);
    setStatus('busy');
    try {
      const sub = await (await ready(5000)).pushManager.getSubscription();
      if (sub) {
        const result = await remove(sub.endpoint); // tell the server first, so it stops sending to this device
        if (!result.ok) throw new Error('remove');
        await sub.unsubscribe();
      }
      setStatus('off');
    } catch {
      setFailed(true);
      setStatus('on');
    }
  }

  const note = status === 'unsupported' ? labels.unsupported : status === 'blocked' ? labels.blocked : null;
  return (
    <section className="surface-card flex flex-col gap-4 p-5 sm:p-6" aria-labelledby="notif-title">
      <div className="flex items-start gap-3">
        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-tint text-brand">
          {status === 'on' ? <Bell className="size-5" strokeWidth={2} aria-hidden="true" /> : <BellOff className="size-5" strokeWidth={2} aria-hidden="true" />}
        </span>
        <div className="min-w-0">
          <h2 id="notif-title" className="type-section text-ink">{labels.title}</h2>
          <p className="mt-1 text-sm text-ink-soft">{labels.help}</p>
        </div>
      </div>
      {note && <Banner tone="info">{note}</Banner>}
      {failed && <Banner tone="danger" title={labels.error}>{''}</Banner>}
      {(status === 'off' || status === 'on' || status === 'busy' || status === 'checking') && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-ink" aria-live="polite">{status === 'on' ? labels.on : labels.off}</p>
          {status === 'on'
            ? <Button variant="outline" size="sm" onClick={disable}>{labels.disable}</Button>
            : <Button size="sm" onClick={enable} loading={status === 'busy' || status === 'checking'}>{labels.enable}</Button>}
        </div>
      )}
      {status === 'on' && (
        <fieldset className="flex flex-col gap-3 border-t border-line pt-4" disabled={prefsBusy}>
          <legend className="mb-1 text-sm font-medium text-ink">{labels.prefsTitle}</legend>
          {role === 'owner' && (<>
            <label className="flex items-center gap-3 text-sm text-ink">
              <Checkbox checked={prefs.attendance} onChange={(e) => changePref('attendance', e.target.checked)} />
              {labels.prefAttendance}
            </label>
            <label className="flex items-center gap-3 text-sm text-ink">
              <Checkbox checked={prefs.joined} onChange={(e) => changePref('joined', e.target.checked)} />
              {labels.prefJoined}
            </label>
          </>)}
          {role === 'teacher' && (
            <label className="flex items-center gap-3 text-sm text-ink">
              <Checkbox checked={prefs.assigned} onChange={(e) => changePref('assigned', e.target.checked)} />
              {labels.prefAssigned}
            </label>
          )}
          {prefsFailed && <Banner tone="danger" title={labels.prefsError}>{''}</Banner>}
        </fieldset>
      )}
    </section>
  );
}
