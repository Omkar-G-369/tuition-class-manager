import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { PreferenceSwitchers } from '@/components/settings/PreferenceSwitchers';
import { BrandMark } from '@/components/ui/BrandMark';
import { Card } from '@/components/ui/Card';
import { FieldError } from '@/components/ui/FieldError';
import { createClient } from '@/lib/supabase/server';
import { safeNextPath } from '@/lib/auth/safe-redirect';

type Props = { searchParams: Promise<{ next?: string | string[]; error?: string | string[] }> };

export default async function LoginPage({ searchParams }: Props) {
  const sp = await searchParams;
  const next = safeNextPath(Array.isArray(sp.next) ? sp.next[0] : sp.next);
  const hasError = (Array.isArray(sp.error) ? sp.error[0] : sp.error) === 'auth';
  const { data } = await (await createClient()).auth.getUser();
  if (data.user) redirect(next);
  const t = await getTranslations('Login');
  const common = await getTranslations('Common');
  return (
    <main className="page-enter mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center gap-5 px-4 py-8 sm:px-6">
      <header className="hero-panel flex flex-col items-start gap-4 p-6 sm:p-8">
        <div className="relative z-10 flex items-center gap-3 text-brand">
          <BrandMark /><span className="text-xl font-bold">{common('appName')}</span>
        </div>
        <div className="relative z-10">
          <h1 className="type-page text-ink">{t('title')}</h1>
          <p className="mt-1 text-ink-soft">{t('subtitle')}</p>
        </div>
      </header>
      <Card className="flex flex-col gap-4">
        {hasError && <FieldError id="login-error" message={t('authFailed')} />}
        <GoogleSignInButton next={next} label={t('google')} busyLabel={t('opening')} errorLabel={t('startFailed')} />
        <p className="text-sm text-ink-soft">{t('staffOnly')}</p>
      </Card>
      <PreferenceSwitchers />
    </main>
  );
}
