"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

type Item = { label: string; accessibleLabel?: string; href: string; icon: ReactNode; badge?: number | string };

export function BottomTabs({ label, Items }: { label: string; Items: Item[] }) {
  const pathname = usePathname();
  return (
    <nav data-bottom-tabs aria-label={label} className="fixed inset-x-0 bottom-3 mx-1 z-40 rounded-full border border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-nav sm:inset-x-4 sm:bottom-3 sm:mx-auto sm:max-w-xl sm:rounded-full sm:pb-0">
      <ul className="mx-auto grid max-w-xl grid-cols-5 px-1  ">
        {Items.map(item => {
          const active = item.href === '/app' ? pathname === '/app'
            : pathname === item.href || pathname.startsWith(item.href + '/');
          return (
            <li key={item.href} className="min-w-0">
              <Link href={item.href} aria-label={item.accessibleLabel} aria-current={active ? 'page' : undefined}
                className={`tap focus-ring flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-1.5 text-center transition-colors duration-150 motion-reduce:transition-none ${active ? 'font-bold text-brand' : 'font-medium text-ink-soft'}`}>
                <span className={`relative flex h-8 w-14 max-w-full items-center justify-center rounded-full transition-colors duration-150 motion-reduce:transition-none ${active ? 'bg-brand-tint text-brand' : ''}`}>
                  {item.icon}
                  {item.badge != null && item.badge !== 0 && (
                    <span className="absolute -right-1 -top-1 rounded-full bg-brand px-1 text-xs text-brand-ink">{item.badge}</span>
                  )}
                </span>
                <span className="whitespace-nowrap text-xs leading-tight">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
