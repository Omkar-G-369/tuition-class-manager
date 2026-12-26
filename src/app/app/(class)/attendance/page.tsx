import { SectionPlaceholder } from "@/components/SectionPlaceholder";
import { getTranslations } from "next-intl/server";

export default async function AttendancePage() {

    const t = await getTranslations('Tabs');

  return <SectionPlaceholder title={t('attendance')} />
}
