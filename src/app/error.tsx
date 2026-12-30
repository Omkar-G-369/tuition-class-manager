"use client";

import { CircleAlert, House, RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { BrandMark } from '@/components/ui/BrandMark';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations('ErrorPage');
  const common = useTranslations('Common');
  // The message and stack can contain private server information.
  const reference = error.digest && /^[a-zA-Z0-9_-]{1,64}$/.test(error.digest)
    ? error.digest
    : null;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center gap-5 px-4 py-8 sm:px-6">
      <div className="flex items-center gap-3 text-brand">
        <BrandMark />
        <span className="text-xl font-bold">{common('appName')}</span>
      </div>
      <Card className="flex flex-col gap-5 p-5 sm:p-7">
        <div role="alert" className="flex flex-col items-start gap-3">
          <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-danger-tint text-danger">
            <CircleAlert className="size-7" strokeWidth={2} aria-hidden="true" />
          </span>
          <h1 className="type-page break-words text-ink">{t('title')}</h1>
          <p className="break-words text-ink-soft">{t('message')}</p>
        </div>
        {reference && (
          <p className="break-words rounded-xl bg-field px-3 py-2 text-sm text-ink-soft">
            {t('reference', { reference })}
          </p>
        )}
        <div className="flex flex-col gap-3 border-t border-line pt-5 sm:flex-row">
          <Button type="button" onClick={reset} className="flex-1">
            <RotateCcw className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
            {t('retry')}
          </Button>
          <Button href="/" variant="secondary" className="flex-1">
            <House className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
            {t('home')}
          </Button>
        </div>
      </Card>
    </main>
  );
}
