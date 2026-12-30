'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

export type ToastTone = 'success' | 'error';
type ToastInput = { message: string; tone: ToastTone; id?: string; target?: HTMLDialogElement | null };
type ToastItem = ToastInput & { id: string; revision: number };
type ToastContextValue = { notify: (toast: ToastInput) => void };
const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}

function Toast({ item, dismiss }: { item: ToastItem; dismiss: () => void }) {
  const t = useTranslations('Common');
  const [closing, setClosing] = useState(false);
  const [paused, setPaused] = useState(false);
  const Icon = item.tone === 'success' ? CircleCheck : CircleAlert;

  useEffect(() => {
    if (closing) {
      const timer = window.setTimeout(dismiss, 200);
      return () => window.clearTimeout(timer);
    }
    if (paused) return;
    const timer = window.setTimeout(() => setClosing(true), item.tone === 'error' ? 6000 : 4000);
    return () => window.clearTimeout(timer);
  }, [closing, paused, dismiss, item.tone]);

  return (
    <div className={`app-toast pointer-events-auto flex items-start gap-3 rounded-2xl border p-4 shadow-card ${closing ? 'app-toast-exit' : ''} ${item.tone === 'success'
      ? 'border-success/30 bg-surface text-success' : 'border-danger/30 bg-surface text-danger'}`}
      role={item.tone === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
      }}>
      <span className={`inline-flex size-9 shrink-0 items-center justify-center rounded-xl ${item.tone === 'success' ? 'bg-success-tint' : 'bg-danger-tint'}`}>
        <Icon className="size-5" strokeWidth={2} aria-hidden="true" />
      </span>
      <p className="min-w-0 flex-1 break-words pt-1.5 text-sm font-semibold text-ink">{item.message}</p>
      <button type="button" onClick={() => setClosing(true)} aria-label={t('dismissNotification')}
        className="focus-ring inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-soft hover:bg-field">
        <X className="size-4" strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );
}

function ToastStack({ items, remove }: { items: ToastItem[]; remove: (id: string) => void }) {
  return <div className="toast-viewport pointer-events-none fixed inset-x-0 z-[60] mx-auto flex w-full max-w-lg flex-col gap-2 px-4">
    {items.map(item => <ToastEntry key={item.id + ':' + item.revision} item={item} remove={remove} />)}
  </div>;
}

function ToastEntry({ item, remove }: { item: ToastItem; remove: (id: string) => void }) {
  const dismiss = useCallback(() => remove(item.id), [remove, item.id]);
  return <Toast item={item} dismiss={dismiss} />;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const sequence = useRef(0);
  const notify = useCallback((input: ToastInput) => {
    const id = input.id ?? 'toast-' + ++sequence.current;
    setItems(previous => {
      const existing = previous.find(item => item.id === id);
      const next = { ...input, id, revision: (existing?.revision ?? 0) + 1 };
      return [...previous.filter(item => item.id !== id), next].slice(-3);
    });
  }, []);
  const remove = useCallback((id: string) => setItems(previous => previous.filter(item => item.id !== id)), []);
  const targets = Array.from(new Set(items.flatMap(item => item.target ? [item.target] : [])));
  const globalItems = items.filter(item => !item.target);
  return <ToastContext.Provider value={{ notify }}>
    {children}
    {globalItems.length > 0 && <ToastStack items={globalItems} remove={remove} />}
    {targets.map(target => createPortal(
      <ToastStack items={items.filter(item => item.target === target)} remove={remove} />, target,
    ))}
  </ToastContext.Provider>;
}
