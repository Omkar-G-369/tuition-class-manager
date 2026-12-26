import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getMyClass } from '@/lib/classes/classes';

export default async function ClassHome() {
  const myClass = await getMyClass();
  if (!myClass) redirect('/app/new-class'); // the layout already checked; this also narrows the type
  const t = await getTranslations('ClassHome');

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-8">
      <p className="text-sm text-ink-soft">{t('welcome')}</p>
      <h1 className="text-3xl font-bold text-brand">{myClass.name}</h1>
      <p className="text-base font-semibold text-ink-soft">
        {myClass.role === 'owner' ? t('roleOwner') : t('roleTeacher')}
      </p>
      <p className="text-lg text-ink-soft">{t('empty')}</p>
    </main>
  );
}