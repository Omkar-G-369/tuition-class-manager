import { createTeacherInvite } from "@/actions/team-actions";
import { InviteForm } from "@/components/team/InviteForm";
import { AppHeader } from "@/components/layout/AppHeader";
import { PageContainer } from "@/components/ui/PageContainer";
import { requireUser } from "@/lib/auth/auth";
import { getMyClass } from "@/lib/classes/classes";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import React from "react";
import { MailPlus } from 'lucide-react';

export default async function InviteTeacherPage() {
  await requireUser();
  const myClass = await getMyClass();

  if (!myClass) redirect("/app/new-class");
  if (myClass.role !== "owner") redirect("/app/more");

  const t = await getTranslations("Team");
  const errorKeys = [
    "email_required",
    "email_too_long",
    "email_invalid",
    "not_signed_in",
    "not_allowed",
    "invalid_email",
    "too_many_invites",
    "unknown",
  ] as const;
  const errors = Object.fromEntries(
    errorKeys.map((k) => [k, t(`inviteErrors.${k}`)]),
  );

  return (
    <>
      <AppHeader title={t("inviteTitle")} backHref="/app/team" />
      <PageContainer>
        <section className="hero-panel flex flex-col gap-3 p-5 sm:p-7">
          <span className="relative z-10 icon-tile"><MailPlus className="size-6" aria-hidden="true" /></span>
          <h2 className="relative z-10 type-section text-ink">{t("inviteTitle")}</h2>
          <p className="relative z-10 text-sm text-ink-soft">{t("inviteHelp")}</p>
        </section>
        <InviteForm
          action={createTeacherInvite}
          labels={{
            email: t("email"),
            submit: t("createInvite"),
            saving: t("saving"),
            linkTitle: t("linkTitle"),
            linkWarning: t("linkWarning"),
            copy: t("copy"),
            copied: t("copied"),
            whatsapp: t("whatsapp"),
            another: t("another"),
            shareMessage: t("shareMessage", { className: myClass.name }),
            errors,
          }}
        />
      </PageContainer>
    </>
  );
}
