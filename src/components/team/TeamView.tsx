"use client";

import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Mail, Plus, UsersRound, ChevronRight } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { InviteStatus } from "@/lib/team/invite-status";
import { Button } from "@/components/ui/Button";
import { PageIntro } from "@/components/ui/PageIntro";

export function TeamView({
  teachers,
  requests,
  pagination,
  revokeInvite,
}: {
  teachers: {
    id: string;
    joined: string;
    name: string | null;
    phone: string | null;
    email: string | null;
    number: number;
  }[];
  requests: { id: string; email: string; status: InviteStatus }[];
  pagination: ReactNode;
  revokeInvite: (formData: FormData) => Promise<void>;
}) {
  const t = useTranslations("Team");
  const [tab, setTab] = useState<"teachers" | "requests">("teachers");
  const id = useId();
  const tabs = ["teachers", "requests"] as const;
  return (
    <div className="flex flex-col gap-5">
      <PageIntro
        title={t("moreLink")}
        description={t("teamSummary")}
        icon={<UsersRound className="size-6" />}
        action={
          <Button href="/app/team/invite">
            <Plus className="size-5" aria-hidden="true" />
            {t("inviteButton")}
          </Button>
        }
      />
      <div
        role="tablist"
        aria-label={t("title")}
        className="grid grid-cols-2 gap-1 rounded-2xl border border-line bg-field p-1"
      >
        {tabs.map((key) => {
          const Icon = key === "teachers" ? UsersRound : Mail;
          return (
            <button
              key={key}
              id={`${id}-${key}`}
              type="button"
              role="tab"
              aria-selected={tab === key}
              aria-controls={`${id}-panel`}
              tabIndex={tab === key ? 0 : -1}
              onClick={() => setTab(key)}
              onKeyDown={(event) => {
                if (
                  !["ArrowLeft", "ArrowRight", "Home", "End"].includes(
                    event.key,
                  )
                )
                  return;
                event.preventDefault();
                const next =
                  event.key === "Home"
                    ? "teachers"
                    : event.key === "End"
                      ? "requests"
                      : key === "teachers"
                        ? "requests"
                        : "teachers";
                setTab(next);
                document.getElementById(`${id}-${next}`)?.focus();
              }}
              className={`focus-ring flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 py-2 transition-colors motion-reduce:transition-none ${tab === key ? "bg-surface font-bold text-brand shadow-sm" : "font-medium text-ink-soft"}`}
            >
              <Icon className="size-5 shrink-0" aria-hidden="true" />
              {t(key === "teachers" ? "teachersTab" : "requestsTab")}
            </button>
          );
        })}
      </div>
      <section
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-${tab}`}
        className="flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="type-section text-ink">
            {t(tab === "teachers" ? "teachersTab" : "requestsTab")}
          </h2>
          <span className="rounded-full border border-line bg-surface px-3 py-1 text-sm font-semibold text-ink-soft">
            {tab === "teachers" ? teachers.length : requests.length}
          </span>
        </div>
        {tab === "teachers" ? (
          teachers.length === 0 ? (
            <EmptyState
              icon={<UsersRound className="size-6" aria-hidden="true" />}
              message={t("noTeachers")}
            />
          ) : (
            teachers.map((teacher) => (
              <Card key={teacher.id} className="flex items-start gap-3">
                <Avatar
                  name={teacher.name || t("teacherN", { n: teacher.number })}
                  size="lg"
                />
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/app/team/${teacher.id}`}
                    className="focus-ring inline-flex items-center gap-1 rounded-sm font-semibold text-ink hover:text-brand"
                  >
                    {teacher.name || t("teacherN", { n: teacher.number })}
                    <ChevronRight
                      className="size-4 text-brand"
                      aria-hidden="true"
                    />
                  </Link>
                  {!teacher.name && (
                    <p className="text-sm text-ink-soft">
                      {t("profileMissing")}
                    </p>
                  )}
                  <p className="text-sm text-ink-soft">
                    {t("joinedOn", { date: teacher.joined })}
                  </p>
                  {teacher.email && (
                    <p className="break-all text-sm text-ink-soft">
                      {teacher.email}
                    </p>
                  )}
                  {teacher.phone && (
                    <a
                      href={`tel:${teacher.phone.replace(/[^+0-9]/g, "")}`}
                      className="focus-ring text-sm font-semibold text-brand"
                    >
                      {t("call")} · {teacher.phone}
                    </a>
                  )}
                </div>
              </Card>
            ))
          )
        ) : requests.length === 0 ? (
          <EmptyState
            icon={<Mail className="size-6" aria-hidden="true" />}
            message={t("noInvites")}
          />
        ) : (
          requests.map((request) => (
            <Card
              key={request.id}
              className="flex flex-wrap items-center gap-4"
            >
              <span className="icon-tile">
                <Mail className="size-6" aria-hidden="true" />
              </span>
              <div className="flex flex-col">
                <div className="min-w-0 flex-1 break-all font-semibold text-ink">
                  {request.email}
                </div>
                <div>
                  <StatusBadge
                    tone={
                      request.status === "pending"
                        ? "warning"
                        : request.status === "joined"
                          ? "success"
                          : "neutral"
                    }
                    label={t(`status.${request.status}`)}
                  />
                </div>
              </div>
              {request.status === "pending" && (
                <form
                  action={revokeInvite}
                  className="w-full border-t border-line pt-2"
                >
                  <input type="hidden" name="inviteId" value={request.id} />
                  <button
                    type="submit"
                    className="tap focus-ring rounded-xl px-3 py-2 text-sm font-semibold text-danger"
                  >
                    {t("cancelInvite")}
                  </button>
                </form>
              )}
            </Card>
          ))
        )}
        {tab === "teachers" && pagination}
      </section>
    </div>
  );
}
