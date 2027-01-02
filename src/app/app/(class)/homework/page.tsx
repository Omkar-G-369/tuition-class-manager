import { SectionPlaceholder } from "@/components/layout/SectionPlaceholder";
import { getTranslations } from "next-intl/server";

export default async function HomeworkPage() {

    const t = await getTranslations('Tabs');

  return <SectionPlaceholder title={t('homework')} />
}
