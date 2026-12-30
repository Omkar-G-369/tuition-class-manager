import Link from 'next/link';
import type { ReactNode } from 'react';

export function ListRow({ leading, title, description, trailing, href, className = '' }: {
  leading?: ReactNode; title: ReactNode; description?: ReactNode; trailing?: ReactNode;
  href?: string; className?: string;
}) {
  const content = <>
    {leading && <span className="shrink-0">{leading}</span>}
    <span className="min-w-0 flex-1">
      <span className="block break-words font-semibold text-ink">{title}</span>
      {description && <span className="mt-0.5 block break-words text-sm text-ink-soft">{description}</span>}
    </span>
    {trailing && <span className="shrink-0">{trailing}</span>}
  </>;
  const classes = `flex min-h-12 items-center gap-3 px-4 py-3 ${className}`;
  return href
    ? <Link href={href} className={`focus-ring transition-colors hover:bg-brand-tint motion-reduce:transition-none ${classes}`}>{content}</Link>
    : <div className={classes}>{content}</div>;
}
