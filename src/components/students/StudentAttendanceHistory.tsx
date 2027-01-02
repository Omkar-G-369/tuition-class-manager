import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarCheck, ChevronLeft, ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { StatusPill } from "@/components/ui/StatusPill";
import { Banner } from "@/components/ui/Banner";
import {
  groupByDate,
  shiftMonth,
  summarize,
  type HistoryRow,
} from "@/lib/attendance/attendance-history";

const tone = {
  present: "success",
  absent: "danger",
  late: "warning",
  leave: "info",
} as const;

// Server component: no JavaScript is sent to the browser for this. The data comes from the student page,
// which already read it under the database's row rules (a teacher only sees their own batches).
export async function StudentAttendanceHistory({
  studentId,
  month,
  currentMonth,
  rows,
  sessions,
  truncated,
}: {
  studentId: string;
  month: string; // YYYY-MM, already checked
  currentMonth: string;
  rows: HistoryRow[];
  sessions: { id: string; name: string }[]; // in display order
  truncated: boolean;
}) {
  const t = await getTranslations("AttendanceHistory");
  const sheet = await getTranslations("AttendanceSheet");
  const locale = await getLocale();
  const summary = summarize(rows);
  const days = groupByDate(
    rows,
    sessions.map((s) => s.id),
  );
  const sessionName = new Map(sessions.map((s) => [s.id, s.name]));
  const monthLabel = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00Z`));
  const dayLabel = (d: string) =>
    new Intl.DateTimeFormat(locale, {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(new Date(`${d}T00:00:00Z`));
  const href = (m: string) =>
    `/app/students/${studentId}?month=${m}&tab=attendance`;
  const previous = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  const number = new Intl.NumberFormat(locale);
  const link =
    "focus-ring tap inline-flex size-11 items-center justify-center rounded-xl border border-line bg-surface text-ink";

  return (
    <Card className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          href={href(previous)}
          aria-label={sheet("previousMonth")}
          className={link}
        >
          <ChevronLeft className="size-5 rtl:rotate-180" aria-hidden="true" />
        </Link>
        <h2 className="type-section break-words text-center text-ink">
          {monthLabel}
        </h2>
        {next <= currentMonth ? (
          <Link
            href={href(next)}
            aria-label={sheet("nextMonth")}
            className={link}
          >
            <ChevronRight
              className="size-5 rtl:rotate-180"
              aria-hidden="true"
            />
          </Link>
        ) : (
          <span className="size-11" aria-hidden="true" />
        )}
      </div>

      <div className="flex flex-col items-center gap-1 rounded-2xl bg-field p-4 text-center">
        <p className="text-4xl font-bold text-ink">
          {summary.percent === null
            ? "—"
            : `${number.format(summary.percent)}%`}
        </p>
        <p className="text-sm text-ink-soft">{t("percentLabel")}</p>
        <p className="mt-1 text-xs text-ink-soft">{t("percentHelp")}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["present", "absent", "late", "leave"] as const).map((k) => (
          <StatusPill key={k} tone={tone[k]}>
            {sheet(k)} · {number.format(summary[k])}
          </StatusPill>
        ))}
      </div>

      {truncated && <Banner tone="info">{t("truncated")}</Banner>}

      {days.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-ink-soft">
          <CalendarCheck className="size-5" aria-hidden="true" />
          {t("none")}
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {days.map((day) => (
            <li key={day.date} className="flex flex-col gap-2 py-3">
              <p className="text-sm font-semibold text-ink">
                {dayLabel(day.date)}
              </p>
              <div className="flex flex-wrap gap-2">
                {day.rows.map((r) => {
                  const status =
                    r.status === "present" ||
                    r.status === "absent" ||
                    r.status === "late" ||
                    r.status === "leave"
                      ? r.status
                      : null;
                  if (!status) return null;
                  return (
                    <StatusPill key={r.session_id} tone={tone[status]}>
                      {sessionName.get(r.session_id) ?? t("otherSession")} ·{" "}
                      {sheet(status)}
                    </StatusPill>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
