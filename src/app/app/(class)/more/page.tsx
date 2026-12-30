import { LogOut, UsersRound, Settings2, UserRound, Layers } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { PreferenceSwitchers } from '@/components/PreferenceSwitchers';
import { signOut } from '@/actions/auth-action';
import { AppHeader } from '@/components/layout/AppHeader';
import { Card } from '@/components/ui/Card';
import { PageContainer } from '@/components/ui/PageContainer';
import { SettingsLink } from '@/components/ui/SettingsLink';
import { getMyClass } from '@/lib/classes/classes';

export default async function MoreFeaturePage() {
  const tabs = await getTranslations('Tabs');
  const t = await getTranslations('App');
  const common = await getTranslations('Common');
  const team = await getTranslations('Team');
  const profile = await getTranslations('Profile');
  const groups = await getTranslations('Groups');
  const myClass = await getMyClass();

  return (
    <>
      <AppHeader title={tabs('more')} />
      <PageContainer className="gap-6">
        <section className="hero-panel flex items-center gap-4 p-5 sm:p-7">
          <span className="relative z-10 inline-flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand text-brand-ink">
            <Settings2 className="size-7" aria-hidden="true" />
          </span>
          <div className="relative z-10 min-w-0">
            <h2 className="break-words text-2xl font-bold tracking-tight text-ink">{tabs('more')}</h2>
            {myClass && <p className="break-words text-sm font-medium text-ink-soft">{myClass.name}</p>}
          </div>
        </section>
        {myClass?.role === 'owner' && (
          <section className="flex flex-col gap-3">
            <h2 className="type-section text-ink">{team('title')}</h2>
            <SettingsLink href="/app/team" title={team('moreLink')} description={team('teamSummary')}
              icon={<UsersRound className="size-6" aria-hidden="true" />} />
            <SettingsLink href="/app/groups" title={groups('title')} description={groups('intro')}
              icon={<Layers className="size-6" aria-hidden="true" />} />
          </section>
        )}
        <section className="flex flex-col gap-3">
          <h2 className="type-section text-ink">{common('theme')} · {common('language')}</h2>
          <PreferenceSwitchers />
        </section>
        <Card className="flex flex-col gap-4">
          <h2 className="type-section flex items-center gap-3 text-ink">
            <span className="icon-tile"><LogOut className="size-5" aria-hidden="true" /></span>
            {common('account')}
          </h2>
          <SettingsLink href="/app/profile" title={profile('title')} icon={<UserRound className="size-6" aria-hidden="true" />} />
          <form action={signOut} className="flex flex-col gap-2 border-t border-line pt-4">
            <button className="tap focus-ring rounded-xl border border-line-strong bg-field px-4 py-3 font-semibold text-ink"
              type="submit" name="scope" value="local">{t('signOut')}</button>
            <button className="tap focus-ring rounded-xl px-4 py-3 font-semibold text-danger hover:bg-danger-tint"
              type="submit" name="scope" value="global">{t('signOutAll')}</button>
          </form>
        </Card>
      </PageContainer>
    </>
  );
}
