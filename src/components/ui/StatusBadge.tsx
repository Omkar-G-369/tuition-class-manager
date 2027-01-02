const tones = {
  neutral: "bg-bg text-ink-soft border-line",
  success: "bg-success-tint text-success border-success/30",
  warning: "bg-warning-tint text-warning border-warning/30",
  danger: "bg-danger-tint text-danger border-danger/30",
} as const;

// Always provide a visible status label.
export function StatusBadge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: keyof typeof tones;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-semibold ${tones[tone]}`}
    >
      {label}
    </span>
  );
}
