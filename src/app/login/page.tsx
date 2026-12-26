import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { GoogleSignInButton } from '@/components/GoogleSignInButton';
import { PreferenceSwitchers } from '@/components/PreferenceSwitchers';
import { createClient } from '@/lib/supabase/server';
import { safeNextPath } from '@/lib/auth/safe-redirect';

type Props = { searchParams: Promise<{ next?: string | string[]; error?: string | string[] }> };

export default async function LoginPage({ searchParams }: Props) {
  const sp = await searchParams;
  const next = safeNextPath(Array.isArray(sp.next) ? sp.next[0] : sp.next);
  const hasError = (Array.isArray(sp.error) ? sp.error[0] : sp.error) === 'auth'; // fixed text only, never echoed

  // already signed in: skip the login page
  const { data } = await (await createClient()).auth.getUser();
  if (data.user) redirect(next);

  const t = await getTranslations('Login');
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-brand">{t('title')}</h1>
        <p className="text-lg text-ink-soft">{t('subtitle')}</p>
      </header>

      <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4">
        {hasError && (
          <p role="alert" className="text-base text-danger">
            {t('authFailed')}
          </p>
        )}
        <GoogleSignInButton next={next} label={t('google')} busyLabel={t('opening')} errorLabel={t('startFailed')} />
        <p className="text-sm text-ink-soft">{t('staffOnly')}</p>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-4">
        <PreferenceSwitchers />
      </section>
    </main>
  );
}