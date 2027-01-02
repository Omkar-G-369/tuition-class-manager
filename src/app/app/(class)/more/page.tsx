import {
  LogOut,
  UsersRound,
  Settings2,
  UserRound,
  Layers,
  BookOpen,
  CalendarDays,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PreferenceSwitchers } from "@/components/settings/PreferenceSwitchers";
import { signOut } from "@/actions/auth-action";
import { AppHeader } from "@/components/layout/AppHeader";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";
import { SettingsLink } from "@/components/ui/SettingsLink";
import { getMyClass } from "@/lib/classes/classes";
import { PageIntro } from "@/components/ui/PageIntro";
import { NotificationToggle } from "@/components/settings/NotificationToggle";
import {
  savePushSubscription,
  removePushSubscription,
  setPushPreferences,
} from "@/actions/push-actions";
import { PushSignOutForm } from "@/components/auth/PushSignOutForm";
import { prefsFromRow } from "@/lib/push/push-prefs";
import { createClient } from "@/lib/supabase/server";
import { getPushEnv } from "@/lib/push/push-config";

export default async function MoreFeaturePage() {
  const tabs = await getTranslations("Tabs");
  const t = await getTranslations("App");
  const common = await getTranslations("Common");
  const team = await getTranslations("Team");
  const profile = await getTranslations("Profile");
  const groups = await getTranslations("Groups");
  const parentSettings = await getTranslations("ParentSettings");
  const subjects = await getTranslations("Subjects");
  const timetable = await getTranslations("Timetable");
  const myClass = await getMyClass();
  const notifications = await getTranslations("Notifications");
  const pushEnv = getPushEnv();
  // my own row only (RLS); no row yet means "everything on"
  const prefsRow =
    pushEnv && myClass
      ? (
          await (
            await createClient()
          )
            .from("push_preferences")
            .select("attendance_saved, teacher_joined, assigned_to_you")
            .maybeSingle()
        ).data
      : null;

  return (
    <>
      <AppHeader title={tabs("more")} />
      <PageContainer width="reading" className="page-enter gap-6">
        <PageIntro
          title={tabs("more")}
          description={myClass?.name}
          icon={<Settings2 className="size-6" />}
        />
        {pushEnv && (
          <NotificationToggle
            vapidPublicKey={pushEnv.publicKey}
            save={savePushSubscription}
            remove={removePushSubscription}
            savePrefs={setPushPreferences}
            role={myClass?.role === "owner" ? "owner" : "teacher"}
            initialPrefs={prefsFromRow(prefsRow)}
            labels={{
              title: notifications("title"),
              help: notifications("help"),
              enable: notifications("enable"),
              disable: notifications("disable"),
              on: notifications("on"),
              off: notifications("off"),
              blocked: notifications("blocked"),
              unsupported: notifications("unsupported"),
              error: notifications("error"),
              prefsTitle: notifications("prefsTitle"),
              prefAttendance: notifications("prefAttendance"),
              prefJoined: notifications("prefJoined"),
              prefAssigned: notifications("prefAssigned"),
              prefsError: notifications("prefsError"),
            }}
          />
        )}
        <SettingsLink
          href="/app/settings/parent-details"
          title={parentSettings("title")}
          description={parentSettings("intro")}
          icon={<Settings2 className="size-6" aria-hidden="true" />}
        />
        <SettingsLink
          href="/app/timetable"
          title={timetable(myClass?.role === "teacher" ? "myTitle" : "title")}
          icon={<CalendarDays className="size-6" aria-hidden="true" />}
        />
        {myClass?.role === "owner" && (
          <section className="flex flex-col gap-3">
            <h2 className="type-section text-ink">{team("title")}</h2>
            <div className="surface-card divide-y divide-line overflow-hidden">
              <SettingsLink
                grouped
                href="/app/team"
                title={team("moreLink")}
                description={team("teamSummary")}
                icon={<UsersRound className="size-6" aria-hidden="true" />}
              />
              <SettingsLink
                grouped
                href="/app/groups"
                title={groups("title")}
                description={groups("intro")}
                icon={<Layers className="size-6" aria-hidden="true" />}
              />
              <SettingsLink
                grouped
                href="/app/subjects"
                title={subjects("title")}
                icon={<BookOpen className="size-6" aria-hidden="true" />}
              />
            </div>
          </section>
        )}
        <section className="flex flex-col gap-3">
          <h2 className="type-section text-ink">
            {common("theme")} · {common("language")}
          </h2>
          <PreferenceSwitchers />
        </section>
        <Card className="flex flex-col gap-4">
          <h2 className="type-section flex items-center gap-3 text-ink">
            <span className="icon-tile">
              <LogOut className="size-5" aria-hidden="true" />
            </span>
            {common("account")}
          </h2>
          <SettingsLink
            href="/app/profile"
            title={profile("title")}
            icon={<UserRound className="size-6" aria-hidden="true" />}
          />
          <PushSignOutForm
            action={signOut}
            remove={removePushSubscription}
            className="flex flex-wrap gap-2 border-t border-line pt-4"
          >
            <button
              className="tap focus-ring rounded-xl border border-line-strong bg-field px-4 py-2 font-medium text-ink"
              type="submit"
              name="scope"
              value="local"
            >
              {t("signOut")}
            </button>
            <button
              className="tap focus-ring rounded-xl px-4 py-2 font-medium text-danger hover:bg-danger-tint"
              type="submit"
              name="scope"
              value="global"
            >
              {t("signOutAll")}
            </button>
          </PushSignOutForm>
        </Card>
      </PageContainer>
    </>
  );
}
