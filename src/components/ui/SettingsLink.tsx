import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';

export function SettingsLink({ href, title, description, icon, grouped = false }: {
  href: string; title: string; description?: string; icon: ReactNode; grouped?: boolean;
}) {
  return (
    <Link href={href} className={`focus-ring flex items-center gap-3 p-4 ${grouped ? 'transition-colors hover:bg-brand-tint focus-visible:outline-offset-[-3px] motion-reduce:transition-none' : 'interactive-card sm:p-5'}`}>
      <span aria-hidden="true" className="icon-tile size-11 rounded-xl">{icon}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="break-words font-semibold text-ink">{title}</span>
        {description && <span className="break-words text-sm text-ink-soft">{description}</span>}
      </span>
      <ChevronRight className="size-5 shrink-0 text-brand" aria-hidden="true" />
    </Link>
  );
}
