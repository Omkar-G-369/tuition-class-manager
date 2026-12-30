import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';

export function SettingsLink({ href, title, description, icon }: {
  href: string; title: string; description?: string; icon: ReactNode;
}) {
  return (
    <Link href={href} className="interactive-card focus-ring flex items-center gap-4 p-4 sm:p-5">
      <span className="icon-tile size-12 rounded-2xl">{icon}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="break-words font-semibold text-ink">{title}</span>
        {description && <span className="break-words text-sm text-ink-soft">{description}</span>}
      </span>
      <ChevronRight className="size-5 shrink-0 text-brand" aria-hidden="true" />
    </Link>
  );
}
