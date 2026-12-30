import { BookOpen, CalendarCheck, GraduationCap, School, UsersRound, Wallet } from 'lucide-react';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getMyClass } from '@/lib/classes/classes';
import { AppHeader } from '@/components/layout/AppHeader';
import { FeatureCard } from '@/components/ui/FeatureCard';
import { PageContainer } from '@/components/ui/PageContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StatusPill } from '@/components/ui/StatusPill';

export default async function ClassHome() {
  const myClass = await getMyClass();
  if (!myClass) redirect('/app/new-class');
  const t = await getTranslations('ClassHome');
  const tabs = await getTranslations('Tabs');
  const batches = await getTranslations('Batches');
  const links = [
    { href: '/app/attendance', title: tabs('attendance'), Icon: CalendarCheck, tone: 'brand' as const },
    { href: '/app/students', title: t('students'), Icon: UsersRound, tone: 'accent' as const },
    { href: '/app/batches', title: batches('title'), Icon: GraduationCap, tone: 'info' as const },
    { href: '/app/fees', title: tabs('fees'), Icon: Wallet, tone: 'warning' as const },
  ];
  return <>
    <AppHeader title={t('dashboard')} />
    <PageContainer width="wide" className="page-enter gap-7">
      <section className="hero-panel flex flex-col gap-5 p-5 sm:p-8">
        <div className="relative z-10 flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-brand">{t('welcome')}</p>
          <StatusPill tone="success">{myClass.role === 'owner' ? t('roleOwner') : t('roleTeacher')}</StatusPill>
        </div>
        <div className="relative z-10 flex items-center gap-4">
          <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand text-brand-ink">
            <School className="size-7" strokeWidth={2} aria-hidden="true" />
          </span>
          <h2 className="type-page break-words text-ink sm:text-3xl">{myClass.name}</h2>
        </div>
      </section>
      <section className="flex flex-col gap-4">
        <SectionHeader title={t('quickAccess')} />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {links.map(({ href, title, Icon, tone }) => <FeatureCard key={href} href={href} title={title} tone={tone}
            icon={<Icon className="size-6" strokeWidth={2} aria-hidden="true" />} />)}
        </div>
        <FeatureCard href="/app/homework" title={tabs('homework')} tone="brand"
          icon={<BookOpen className="size-6" strokeWidth={2} aria-hidden="true" />} compact />
      </section>
    </PageContainer>
  </>;
}
