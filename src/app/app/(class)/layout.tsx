import type { ReactNode } from 'react';
import { requireProfile } from '@/lib/profile/require-profile';
import { getMyClass } from '@/lib/classes/classes';
import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { BottomTabs } from '@/components/layout/BottomTabs';
import { House, CalendarCheck, Wallet, BookOpen, Ellipsis } from 'lucide-react';

export default async function ClassLayout({ children }: { children: ReactNode }) {
  const [, myClass] = await Promise.all([requireProfile(), getMyClass()]);
  if (!myClass) redirect('/app/new-class');
  const t = await getTranslations('Tabs');
  const Items = [
    { href: '/app', label: t('shortHome'), accessibleLabel: t('home'), icon: <House className="size-5" strokeWidth={2} aria-hidden="true" /> },
    { href: '/app/attendance', label: t('shortAttendance'), accessibleLabel: t('attendance'), icon: <CalendarCheck className="size-5" strokeWidth={2} aria-hidden="true" /> },
    { href: '/app/fees', label: t('fees'), icon: <Wallet className="size-5" strokeWidth={2} aria-hidden="true" /> },
    { href: '/app/homework', label: t('shortHomework'), accessibleLabel: t('homework'), icon: <BookOpen className="size-5" strokeWidth={2} aria-hidden="true" /> },
    { href: '/app/more', label: t('more'), icon: <Ellipsis className="size-5" strokeWidth={2} aria-hidden="true" /> },
  ];
  return (
    <>
      <div className="pb-[calc(8rem+env(safe-area-inset-bottom))]">{children}</div>
      <BottomTabs label={t('label')} Items={Items} />
    </>
  );
}
