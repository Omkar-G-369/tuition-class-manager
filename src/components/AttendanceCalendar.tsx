import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { groupHref, type GroupFilter } from "@/lib/groups/group-filter";
import { parseAttendanceDate } from "@/lib/attendance/attendance-schemas";

export async function AttendanceCalendar({
  date,
  today,
  month,
  path,
  filter,
}: {
  date: string;
  today: string;
  month: unknown;
  path: string;
  filter: GroupFilter;
}) {
  const locale = await getLocale();
  const t = await getTranslations("AttendanceSheet");
  const requested = parseAttendanceDate(
    typeof month === "string" ? month + "-01" : null,
  );
  const first =
    requested && requested >= "1900-01-01" && requested <= today
      ? requested
      : date.slice(0, 7) + "-01";
  const start = new Date(first + "T00:00:00Z");
  const year = start.getUTCFullYear();
  const m = start.getUTCMonth();
  const offset = (start.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
  const monthAt = (delta: number) =>
    new Date(Date.UTC(year, m + delta, 1)).toISOString().slice(0, 7);
  const hrefMonth = (delta: number) => {
    const base = groupHref(path, filter, 1, date);
    const url = new URL(base, "https://local.invalid");
    url.searchParams.set("month", monthAt(delta));
    return url.pathname + url.search;
  };
  const monthLabel = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(start);
  const weekday = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    timeZone: "UTC",
  });
  const number = new Intl.NumberFormat(locale);
  return (
    <section
      className="surface-card flex flex-col gap-2 p-3 sm:gap-3 sm:p-5"
      aria-label={t("date")}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="icon-tile size-9 rounded-xl">
            <CalendarDays className="size-5" aria-hidden="true" />
          </span>
          <h2 className="break-words font-bold text-ink">{monthLabel}</h2>
        </div>
        <div className="flex gap-1">
          {first > "1900-01-01" && (
            <Link
              href={hrefMonth(-1)}
              prefetch={false}
              aria-label={t("previousMonth")}
              className="focus-ring flex size-11 items-center justify-center rounded-full border border-line bg-field text-ink hover:bg-brand-tint"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </Link>
          )}
          {monthAt(1) <= today.slice(0, 7) && (
            <Link
              href={hrefMonth(1)}
              prefetch={false}
              aria-label={t("nextMonth")}
              className="focus-ring flex size-11 items-center justify-center rounded-full border border-line bg-field text-ink hover:bg-brand-tint"
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} className="py-1 text-xs font-semibold text-ink-soft">
            {weekday.format(new Date(Date.UTC(2024, 0, 1 + i)))}
          </span>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={`empty-${i}`} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const day = new Date(Date.UTC(year, m, i + 1))
            .toISOString()
            .slice(0, 10);
          const selected = day === date;
          const style = `focus-ring mx-auto flex min-h-7 w-full max-w-7 items-center justify-center rounded-full text-sm font-semibold ${
            selected
              ? "bg-brand text-brand-ink"
              : day === today
                ? "border border-brand text-brand"
                : "text-ink hover:bg-brand-tint"
          }`;
          return day > today ? (
            <span
              key={day}
              className="flex min-h-5 items-center justify-center text-sm text-ink-soft opacity-40"
            >
              {number.format(i + 1)}
            </span>
          ) : (
            <Link
              key={day}
              href={groupHref(path, filter, 1, day)}
              prefetch={false}
              aria-current={selected ? "date" : undefined}
              aria-label={new Intl.DateTimeFormat(locale, {
                dateStyle: "full",
                timeZone: "UTC",
              }).format(new Date(day + "T00:00:00Z"))}
              className={style}
            >
              {number.format(i + 1)}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
