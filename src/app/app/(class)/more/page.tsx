import { getTranslations } from "next-intl/server";
import { PreferenceSwitchers } from "@/components/PreferenceSwitchers";
import { signOut } from "@/actions/auth-action";


export default async function MoreFeaturePage() {

    const tabs = await getTranslations('Tabs');
    const t = await getTranslations('App');

    const btn = 'border border-rose-500 rounded-2xl p-3 text-ink bg-rose-500/15 cursor-pointer'

  return (
    <main className="py-4 px-3 flex flex-col gap-3">
        <h1 className="text-3xl font-semibold text-brand">{tabs('more')}</h1>

        <section>
            <PreferenceSwitchers  />
        </section>

        <form action={signOut} className="flex flex-col gap-3 mt-2">
            <button className={btn} type="submit" name="scope" value="local">
                {t('signOut')}
            </button>

            <button className={btn} type="submit" name="scope" value="global">
                {t('signOutAll')}
            </button>
        </form>
    </main>
  )
}
