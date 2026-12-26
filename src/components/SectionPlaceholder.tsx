import { getTranslations } from "next-intl/server"


export async function SectionPlaceholder({ title }: { title: string} ) {
    const t = await getTranslations('Placeholder');
  return (
    <main className="px-3 py-4 flex flex-col ">
        <h1 className="text-2xl font-semibold text-brand">{title}</h1>
        <p className="text-lg text-ink-soft ">{t('soon')}</p>
    </main>
  )
}
