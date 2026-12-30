import { Search } from "lucide-react";
import type { ComponentProps } from "react";

export function SearchInput({
  className = "",
  ...props
}: Omit<ComponentProps<"input">, "type">) {
  return (
    <div className="relative">
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-ink-soft"
        strokeWidth={2}
        aria-hidden="true"
      />
      <input
        {...props}
        type="search"
        className={`field-control focus-ring pl-11 ${className}`}
      />
    </div>
  );
}
