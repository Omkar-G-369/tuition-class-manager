"use client"

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type Item = {
  label: string;
  href: string;
  icon: ReactNode;
  badge?: number | string;
};

export function BottomTabs({
  label,
  Items,
}: {
  label: string;
  Items: Item[];
}) {
  const pathname = usePathname();

  return (
    <nav
      aria-label={label}
      className="fixed inset-x-0 bottom-0 z-50 border-t rounded-2xl bg-bg border-slate-200/80 backdrop-blur-xl "
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto grid max-w-md grid-cols-5 gap-1 px-2 pt-1.5 pb-1.5">
        {Items.map((item) => {
          const active =
            item.href === "/app"
              ? pathname === "/app"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          const Icon = item.icon;

          return (
            <li key={item.href} className="flex">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={[
                  "group relative flex flex-1 flex-col items-center justify-center gap-1",
                  "rounded-xl px-1 py-2 text-[11px] font-medium tracking-tight",
                  "transition-all duration-200 outline-none",
                  "focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-1",
                  "active:scale-[0.97]",
                  active
                    ? "text-brand"
                    : "text-slate-500 hover:text-slate-800",
                ].join(" ")}
              >
                {/* Active pill indicator */}
                <span
                  aria-hidden="true"
                  className={[
                    "absolute inset-x-2 -top-1.5 h-0.5 rounded-full bg-brand",
                    "transition-all duration-300 ease-out",
                    active ? "opacity-100 scale-x-100" : "opacity-0 scale-x-50",
                  ].join(" ")}
                />

                <span
                  className={[
                    "flex h-6 w-6 items-center justify-center transition-transform duration-200",
                    active ? "scale-105" : "group-hover:scale-105",
                  ].join(" ")}
                >
                  {item.icon}
                </span>

                <span className="leading-none">{item.label}</span>

                {item.badge != null && item.badge !== 0 && (
                  <span className="absolute right-2 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-white">
                    {item.badge}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}