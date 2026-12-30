import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { ToastNotice } from './ToastNotice';

const tones = {
  info: { icon: Info, classes: 'border-info/25 bg-info-tint text-info' },
  success: { icon: CircleCheck, classes: 'border-success/25 bg-success-tint text-success' },
  warning: { icon: TriangleAlert, classes: 'border-warning/25 bg-warning-tint text-warning' },
  danger: { icon: CircleAlert, classes: 'border-danger/25 bg-danger-tint text-danger' },
};

export function Banner({ tone = 'info', title, children, className = '' }: {
  tone?: keyof typeof tones; title?: ReactNode; children: ReactNode; className?: string;
}) {
  if ((tone === 'success' || tone === 'danger') && typeof children === 'string' && !title && !className) {
    return <ToastNotice message={children} tone={tone === 'success' ? 'success' : 'error'} />;
  }
  const { icon: Icon, classes } = tones[tone];
  return <div role={tone === 'danger' ? 'alert' : 'status'} className={`banner-enter flex items-start gap-3 rounded-2xl border p-4 ${classes} ${className}`}>
    <Icon className="mt-0.5 size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
    <div className="min-w-0 break-words">
      {title && <p className="font-semibold">{title}</p>}
      <div className="text-sm">{children}</div>
    </div>
  </div>;
}
