import type { ReactNode } from 'react';

const tones = {
  neutral: 'border-line bg-bg text-ink-soft',
  success: 'border-success/30 bg-success-tint text-success',
  warning: 'border-warning/30 bg-warning-tint text-warning',
  danger: 'border-danger/30 bg-danger-tint text-danger',
  info: 'border-info/30 bg-info-tint text-info',
} as const;

export function StatusPill({ children, tone = 'neutral', className = '' }: {
  children: ReactNode; tone?: keyof typeof tones; className?: string;
}) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold leading-normal ${tones[tone]} ${className}`}>{children}</span>;
}
