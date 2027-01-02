import { Clock } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { AppHeader } from '@/components/layout/AppHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageContainer } from '@/components/ui/PageContainer';

export async function SectionPlaceholder({ title }: { title: string }) {
  const t = await getTranslations('Placeholder');
  return (
    <>
      <AppHeader title={title} />
      <PageContainer>
        <EmptyState icon={<Clock className="size-6" strokeWidth={2} aria-hidden="true" />} message={t('soon')} />
      </PageContainer>
    </>
  );
}