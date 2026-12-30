import { getTranslations } from "next-intl/server";
import { ChevronRight, Layers } from "lucide-react";
import Link from "next/link";
import { requireUser } from "@/lib/auth/auth";
import { getMyClass } from "@/lib/classes/classes";
import { AppHeader } from "@/components/layout/AppHeader";
import { PageContainer } from "@/components/ui/PageContainer";
import { EmptyState } from "@/components/ui/EmptyState";
import { AttendanceCalendar } from "@/components/AttendanceCalendar";
import { todayIST } from "@/lib/attendance/attendance-schemas";

export default async function AttendancePage() {
  const { supabase, user } = await requireUser();
  const myClass = await getMyClass();
  const tabs = await getTranslations("Tabs");
  const t = await getTranslations("Team");

  // const date = todayIST();


  if (!myClass) return null;
  const [batches, assignments] = await Promise.all([
    supabase
      .from("batches")
      .select("id, name")
      .eq("class_id", myClass.id)
      .is("archived_at", null)
      .order("name")
      .order("id"),
    myClass.role === "owner"
      ? supabase
          .from("batch_assignments")
          .select("batch_id")
          .eq("class_id", myClass.id)
          .eq("user_id", user.id)
      : Promise.resolve(null),
  ]);
  if (batches.error || assignments?.error)
    throw new Error("Could not load attendance batches");
  const mine = new Set((assignments?.data ?? []).map((a) => a.batch_id));
  const rows = batches.data ?? [];
  const section = (title: string, items: typeof rows) =>
    items.length > 0 && (
      <section className="flex flex-col gap-3">
        <h2 className="type-section text-ink">{title}</h2>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {items.map((b) => (
            <Link
              key={b.id}
              href={`/app/attendance/${b.id}`}
              className="interactive-card focus-ring flex items-center gap-3 p-3 sm:p-4"
            >
              <span className="icon-tile">
                <Layers className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 break-words font-semibold text-ink">
                {b.name}
              </span>
              <ChevronRight
                className="size-5 shrink-0 text-ink-soft"
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      </section>
    );
  return (
    <>
      <AppHeader title={tabs("attendance")} />
      <PageContainer width="wide">
        {rows.length === 0 ? (
          <EmptyState
            icon={<Layers className="size-6" aria-hidden="true" />}
            message={t("noBatches")}
          />
        ) : myClass.role === "owner" ? (
          <>
            {/* <AttendanceCalendar 
              
            /> */}
            {section(
              t("myBatches"),
              rows.filter((b) => mine.has(b.id)),
            )}
            {section(
              t("otherBatches"),
              rows.filter((b) => !mine.has(b.id)),
            )}
          </>
        ) : (
          section(t("myBatches"), rows)
        )}
      </PageContainer>
    </>
  );
}
