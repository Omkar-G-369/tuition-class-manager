import { getTranslations } from 'next-intl/server';
import { AppHeader } from '@/components/layout/AppHeader';
import { PageContainer } from '@/components/ui/PageContainer';
import { ProfileForm } from '@/components/settings/ProfileForm';
import { requireUser } from '@/lib/auth/auth';
import { saveProfile } from '@/actions/profile-actions';
import { Avatar } from '@/components/ui/Avatar';

export default async function ProfilePage() {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase.from('profiles').select('display_name, phone').eq('user_id', user.id).maybeSingle();
  if (error) throw new Error('Could not load profile');
  const t = await getTranslations('Profile');
  const metadataName: unknown = user.user_metadata.full_name;
  const keys = ['name_required', 'name_too_long', 'name_invalid', 'phone_invalid', 'not_signed_in', 'invalid', 'unknown'] as const;
  return <>
    <AppHeader title={t('title')} backHref="/app/more" />
    <PageContainer width="reading" className="page-enter">
      <section className="hero-panel flex items-center gap-4 p-5 sm:p-6">
        <Avatar name={data?.display_name ?? (typeof metadataName === 'string' ? metadataName : '')} size="lg" className="relative z-10 size-16 text-xl" />
        <div className="relative z-10 min-w-0">
          <h2 className="type-section text-ink">{t('title')}</h2>
          <p className="mt-1 text-sm text-ink-soft">{t('intro')}</p>
        </div>
      </section>
      <ProfileForm action={saveProfile} initial={{ name: data?.display_name ?? (typeof metadataName === 'string' ? metadataName.slice(0, 80) : ''), phone: data?.phone ?? '' }}
        email={user.email ?? ''} labels={{
          name: t('name'), phone: t('phone'), phoneHelp: t('phoneHelp'), email: t('email'), emailHelp: t('emailHelp'),
          save: t('save'), saving: t('saving'), errors: Object.fromEntries(keys.map(k => [k, t(`errors.${k}`)])),
        }} />
    </PageContainer>
  </>;
}
