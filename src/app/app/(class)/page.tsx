import { Layers, School, Users } from 'lucide-react';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getMyClass } from '@/lib/classes/classes';
import { AppHeader } from '@/components/layout/AppHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { FeatureCard } from '@/components/ui/FeatureCard';
import { PageContainer } from '@/components/ui/PageContainer';
import { SectionTitle } from '@/components/ui/SectionTitle';

export default async function ClassHome() {
  const myClass = await getMyClass();
  if (!myClass) redirect('/app/new-class');
  const t = await getTranslations('ClassHome');
  const batches = await getTranslations('Batches');

  return (
    <>
      <AppHeader title={t('dashboard')} />
      <PageContainer className="gap-7">
        <section className="hero-panel flex flex-col gap-4 p-5 sm:p-7">
          <div className="relative z-10 flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-brand">{t('welcome')}</p>
            <span className="icon-tile border border-brand/20 bg-surface/70">
              <School className="size-6" strokeWidth={2} aria-hidden="true" />
            </span>
          </div>
          <div className="relative z-10 flex flex-col items-start gap-3">
            <h2 className="break-words text-2xl font-bold leading-snug tracking-tight text-ink sm:text-3xl">{myClass.name}</h2>
            <StatusBadge tone="success" label={myClass.role === 'owner' ? t('roleOwner') : t('roleTeacher')} />
          </div>
        </section>
        <section className="flex flex-col gap-4">
          <SectionTitle>{t('quickAccess')}</SectionTitle>
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4">
            <FeatureCard href="/app/batches" title={batches('title')} description={t('batchHint')}
              icon={<Layers className="size-6" strokeWidth={2} aria-hidden="true" />} />
            <FeatureCard href='/app/students' title={t('students')} description={t('comingSoon')}
              icon={<Users className="size-6" strokeWidth={2} aria-hidden="true" />} />
          </div>
          
        </section>
      </PageContainer>
    </>
  );
}
