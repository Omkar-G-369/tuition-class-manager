import { AppHeader } from "@/components/layout/AppHeader";
import { PageContainer } from "@/components/ui/PageContainer";
import { requireUser } from "@/lib/auth/auth";
import { getMyClass } from "@/lib/classes/classes";
import { countTeachers, loadTeam } from "@/lib/team/list-team";
import {
  clampPage,
  pageHref,
  parsePage,
  totalPages,
  PAGE_SIZE,
} from "@/lib/shared/pagination";
import { Pagination } from "@/components/shared/Pagination";
import { parseTeamError } from "@/lib/team/invite-revoke";
import { revokeInvite } from "@/actions/team-actions";
import { SettingsLink } from "@/components/ui/SettingsLink";
import { FieldError } from "@/components/ui/FieldError";
import { BookOpen } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { TeamView } from "@/components/team/TeamView";
import { getLocale } from "next-intl/server";

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string | string[];
    error?: string | string[];
  }>;
}) {
  const { supabase } = await requireUser();
  const myClass = await getMyClass();

  if (!myClass) redirect("/app/new-class");
  if (myClass.role !== "owner") redirect("/app/more");

  const t = await getTranslations("Team");
  const error = parseTeamError((await searchParams).error);
  const requested = parsePage((await searchParams).page);
  const pages = totalPages(await countTeachers(supabase, myClass.id));
  const page = clampPage(requested, pages);
  if (page !== requested) redirect(pageHref("/app/team", page));
  const { invites, teachers } = await loadTeam(supabase, myClass.id, page);
  const locale = await getLocale();
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  });

  return (
    <>
      <AppHeader title={t("title")} backHref="/app/more" />
      <PageContainer width="reading" className="page-enter">
        <SettingsLink
          href="/app/team/me"
          title={t("myTeaching")}
          icon={<BookOpen className="size-6" aria-hidden="true" />}
        />
        {error && (
          <FieldError id="team-error" message={t(`revokeErrors.${error}`)} />
        )}
        <TeamView
          revokeInvite={revokeInvite}
          teachers={teachers.map((teacher) => ({
            id: teacher.userId,
            name: teacher.name,
            phone: teacher.phone,
            email: teacher.email,
            joined: date.format(new Date(teacher.joinedAt)),
            number: (page - 1) * PAGE_SIZE + teachers.indexOf(teacher) + 1,
          }))}
          pagination={
            <Pagination basePath="/app/team" page={page} pages={pages} />
          }
          requests={invites.map((invite) => ({
            id: invite.id,
            email: invite.email,
            status: invite.status,
          }))}
        />
      </PageContainer>
    </>
  );
}
