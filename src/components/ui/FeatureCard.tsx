import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';

// Provide href only when the feature is available.
export function FeatureCard({ title, description, icon, href }: {
  title: string; description?: string; icon: ReactNode; href?: string;
}) {
  const content = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="icon-tile">{icon}</span>
        {href && <ChevronRight className="size-5 text-ink-soft" strokeWidth={2} aria-hidden="true" />}
      </div>
      <div className="flex flex-col gap-1">
        <h3 className="break-words text-lg font-bold text-ink">{title}</h3>
        {description && <p className="break-words text-sm text-ink-soft">{description}</p>}
      </div>
    </>
  );
  const layout = 'flex min-w-0 flex-col gap-4 p-4 sm:p-5';
  return href
    ? <Link href={href} className={`interactive-card focus-ring ${layout}`}>{content}</Link>
    : <div className={`surface-card ${layout}`}>{content}</div>;
}