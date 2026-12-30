'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function Modal({ open, onClose, title, children, actions, closeLabel }: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  actions?: ReactNode;
  closeLabel: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      delete dialog.dataset.closing;
      if (!dialog.open) dialog.showModal();
      return;
    }
    if (!dialog.open) return;
    dialog.dataset.closing = 'true';
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => {
      dialog.close();
      delete dialog.dataset.closing;
    }, reducedMotion ? 0 : 180);
    return () => window.clearTimeout(timer);
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="app-modal"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) onClose();
      }}
    >
      <div className="flex flex-col">
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <h2 id={titleId} className="type-section min-w-0 break-words text-ink">{title}</h2>
          <button type="button" onClick={onClose} aria-label={closeLabel}
            className="focus-ring inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-ink-soft hover:bg-brand-tint hover:text-brand">
            <X className="size-5" strokeWidth={2} aria-hidden="true" />
          </button>
        </header>
        <div className="px-5 py-5 text-ink sm:px-6">{children}</div>
        {actions && <footer className="flex flex-wrap justify-end gap-2 border-t border-line bg-field px-5 py-4 sm:px-6">{actions}</footer>}
      </div>
    </dialog>
  );
}
