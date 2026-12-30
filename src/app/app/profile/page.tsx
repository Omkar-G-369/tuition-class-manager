import { getTranslations } from 'next-intl/server';
import { AppHeader } from '@/components/layout/AppHeader';
import { PageContainer } from '@/components/ui/PageContainer';
import { ProfileForm } from '@/components/ProfileForm';
import { requireUser } from '@/lib/auth/auth';
import { saveProfile } from '@/actions/profile-actions';

export default async function ProfilePage() {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase.from('profiles').select('display_name, phone').eq('user_id', user.id).maybeSingle();
  if (error) throw new Error('Could not load profile');
  const t = await getTranslations('Profile');
  const metadataName: unknown = user.user_metadata.full_name;
  const keys = ['name_required', 'name_too_long', 'name_invalid', 'phone_invalid', 'not_signed_in', 'invalid', 'unknown'] as const;
  return <>
    <AppHeader title={t('title')} backHref="/app/more" />
    <PageContainer>
      <p className="text-ink-soft">{t('intro')}</p>
      <ProfileForm action={saveProfile} initial={{ name: data?.display_name ?? (typeof metadataName === 'string' ? metadataName.slice(0, 80) : ''), phone: data?.phone ?? '' }}
        email={user.email ?? ''} labels={{
          name: t('name'), phone: t('phone'), phoneHelp: t('phoneHelp'), email: t('email'), emailHelp: t('emailHelp'),
          save: t('save'), saving: t('saving'), errors: Object.fromEntries(keys.map(k => [k, t(`errors.${k}`)])),
        }} />
    </PageContainer>
  </>;
}
