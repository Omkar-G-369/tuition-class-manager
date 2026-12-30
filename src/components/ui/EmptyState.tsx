import type { ReactNode } from 'react';
import { Card } from './Card';

// Supply a translated message and an optional action element.
export function EmptyState({ icon, title, message, action }: {
  icon?: ReactNode; title?: string; message: string; action?: ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center gap-3 py-8 text-center sm:py-10">
      {icon && <span aria-hidden="true" className="icon-tile size-12 rounded-2xl">{icon}</span>}
      {title && <h2 className="type-section break-words text-ink">{title}</h2>}
      <p className="max-w-sm break-words text-ink-soft">{message}</p>
      {action}
    </Card>
  );
}
