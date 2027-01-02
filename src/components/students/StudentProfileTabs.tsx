"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  CalendarCheck,
  ChartNoAxesCombined,
  FileText,
  Wallet,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/Card";

const tabKeys = ["progress", "attendance", "fees", "details"] as const;
type TabKey = (typeof tabKeys)[number];
const icons = {
  progress: (
    <ChartNoAxesCombined
      className="size-5"
      strokeWidth={2}
      aria-hidden="true"
    />
  ),
  attendance: (
    <CalendarCheck className="size-5" strokeWidth={2} aria-hidden="true" />
  ),
  fees: <Wallet className="size-5" strokeWidth={2} aria-hidden="true" />,
  details: <FileText className="size-5" strokeWidth={2} aria-hidden="true" />,
};

export function StudentProfileTabs({
  children,
  attendance,
  initialTab,
}: {
  children: ReactNode;
  attendance?: ReactNode; // real attendance history; without it the tab shows the old "not available" card
  initialTab?: "attendance"; // set when the page was opened from the month arrows, so the tab stays open
}) {
  const t = useTranslations("StudentProfile");
  const router = useRouter();
  const [selected, setSelected] = useState<TabKey>(initialTab ?? "details");
  const id = useId();

  function selectTab(key: TabKey) {
    setSelected(key);
    if (key === "attendance" && !attendance) {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", "attendance");
      router.push(url.pathname + url.search, { scroll: false });
    }
  }

  function handleKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    let next: number;
    if (event.key === "ArrowRight") next = (index + 1) % tabKeys.length;
    else if (event.key === "ArrowLeft")
      next = (index + tabKeys.length - 1) % tabKeys.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabKeys.length - 1;
    else return;
    event.preventDefault();
    selectTab(tabKeys[next]);
    event.currentTarget.parentElement
      ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
      [next]?.focus();
  }

  return (
    <section className="flex min-w-0 flex-col gap-4">
      <div
        role="tablist"
        aria-label={t("tabsLabel")}
        className="grid grid-cols-2 gap-1 rounded-2xl border border-line bg-field p-1 sm:grid-cols-4"
      >
        {tabKeys.map((key, index) => (
          <button
            key={key}
            id={`${id}-tab-${key}`}
            type="button"
            role="tab"
            aria-selected={selected === key}
            aria-controls={`${id}-panel-${key}`}
            tabIndex={selected === key ? 0 : -1}
            onClick={() => selectTab(key)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`focus-ring flex min-h-11 min-w-0 items-center justify-start gap-2 rounded-xl px-3 py-2 text-start text-sm leading-snug transition-colors duration-150 motion-reduce:transition-none ${selected === key ? "bg-brand-tint font-bold text-brand" : "font-medium text-ink-soft hover:bg-surface"}`}
          >
            {icons[key]}
            <span className="break-words">{t(key)}</span>
          </button>
        ))}
      </div>
      {tabKeys.map((key) => (
        <div
          key={key}
          id={`${id}-panel-${key}`}
          role="tabpanel"
          aria-labelledby={`${id}-tab-${key}`}
          hidden={selected !== key}
          tabIndex={0}
          className="focus-ring rounded-2xl"
        >
          {key === "details" ? (
            children
          ) : key === "attendance" && attendance ? (
            attendance
          ) : (
            <Card className="flex flex-col items-center gap-3 py-8 text-center">
              <span className="icon-tile size-12">{icons[key]}</span>
              <h2 className="type-section text-ink">{t(key)}</h2>
              <p className="max-w-sm text-sm text-ink-soft">
                {t(`${key}Unavailable`)}
              </p>
            </Card>
          )}
        </div>
      ))}
    </section>
  );
}
