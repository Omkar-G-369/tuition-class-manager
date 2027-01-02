import { createStudent } from '@/actions/student-actions';
import { AppHeader } from '@/components/layout/AppHeader';
import { StudentForm, type StudentFormLabels } from '@/components/students/StudentForm';
import { PageContainer } from '@/components/ui/PageContainer';
import { requireUser } from '@/lib/auth/auth'
import { getMyClass } from '@/lib/classes/classes';
import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';

export default async function AddNewStudent() {

    const { supabase } = await requireUser();
    const myClass = await getMyClass();

    if(myClass?.role !== 'owner') redirect('/app/students');

    const { data , error } = await supabase
        .from('batches')
        .select('id, name')
        .eq('class_id', myClass.id)
        .is('archived_at', null)
        .order('created_at', { ascending: true });

    if(error) throw new Error('could not load batches');
    const { data: groups, error: groupError } = await supabase.from('student_groups').select('id, name')
      .eq('class_id', myClass.id).is('archived_at', null).order('name');
    if (groupError) throw new Error('Could not load groups');
    const g = await getTranslations('Groups');

    const t = await getTranslations('Students');
      const errorKeys = [
    'name_required', 'name_too_long', 'name_invalid', 'parent_name_too_long', 'parent_name_invalid',
    'parent_phone_invalid', 'batch_invalid', 'consent_required', 'not_allowed', 'invalid_input', 'unknown',
  ] as const;

  const labels: StudentFormLabels = {
    name: t('fields.name'), parentName: t('fields.parentName'), parentPhone: t('fields.parentPhone'),
    batch: t('fields.batch'), noBatch: t('noBatch'), optional: t('optional'),
    group: g('title'), noGroup: g('none'),
    consent: t('consentText'), submit: t('save'), addAnyway: t('addAnyway'),
    duplicateTitle: t('duplicateTitle'), duplicateHelp: t('duplicateHelp'), saving: t('saving'),
    errors: { ...Object.fromEntries(errorKeys.map((k) => [k, t(`errors.${k}`)])), group_invalid: g('invalidSelection') },
  };


  return (
    <>
        <AppHeader title={t('add')} backHref='/app/students' />
        <PageContainer width="reading" className="page-enter">
            <StudentForm title={t('add')} action={createStudent} labels={labels} batches={data ?? []} groups={groups ?? []} />
        </PageContainer>
    </>
  )
}
