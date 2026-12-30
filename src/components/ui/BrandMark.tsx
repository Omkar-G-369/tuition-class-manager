import { BookOpenCheck } from "lucide-react";

export function BrandMark() {
  return (
    <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand text-brand-ink">
      <BookOpenCheck className="size-6" strokeWidth={2} aria-hidden="true" />
    </span>
  );
}
