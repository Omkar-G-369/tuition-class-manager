import type { ComponentProps } from "react";

export function Radio({
  className = "",
  ...props
}: Omit<ComponentProps<"input">, "type">) {
  return (
    <span className="relative inline-flex shrink-0">
      <input
        {...props}
        type="radio"
        className={`peer focus-ring size-5 appearance-none rounded-full border border-line-strong bg-surface checked:border-brand checked:bg-brand disabled:opacity-50 ${className}`}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 m-auto size-2 rounded-full bg-brand-ink opacity-0 peer-checked:opacity-100"
      />
    </span>
  );
}
