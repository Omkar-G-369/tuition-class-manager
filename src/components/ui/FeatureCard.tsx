import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

const tones = {
  brand: "bg-brand-tint text-brand",
  accent: "bg-accent-tint text-accent",
  info: "bg-info-tint text-info",
  warning: "bg-warning-tint text-warning",
};

export function FeatureCard({
  title,
  description,
  icon,
  href,
  tone = "brand",
  compact = false,
}: {
  title: string;
  description?: string;
  icon: ReactNode;
  href?: string;
  tone?: keyof typeof tones;
  compact?: boolean;
}) {
  const content = (
    <>
      <div
        className={
          compact
            ? "flex items-center"
            : "flex items-center justify-between gap-2"
        }
      >
        <span
          className={`inline-flex size-11 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}
        >
          {icon}
        </span>
        {!compact && href && (
          <ChevronRight className="size-4 text-ink-soft" aria-hidden="true" />
        )}
      </div>
      <div className="min-w-0">
        <h3 className="break-words font-semibold text-ink">{title}</h3>
        {description && (
          <p className="mt-1 break-words text-sm text-ink-soft">
            {description}
          </p>
        )}
      </div>
      {compact && href && (
        <ChevronRight
          className="ml-auto size-5 shrink-0 text-ink-soft"
          aria-hidden="true"
        />
      )}
    </>
  );
  const layout = compact
    ? "flex items-center gap-3 p-3 sm:p-4"
    : "flex min-w-0 flex-col gap-3 p-4 sm:p-5";
  return href ? (
    <Link href={href} className={`interactive-card focus-ring ${layout}`}>
      {content}
    </Link>
  ) : (
    <div className={`surface-card ${layout}`}>{content}</div>
  );
}
