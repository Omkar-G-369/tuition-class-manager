import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { updateStudent } from '@/actions/student-edit-actions';
import { AppHeader } from '@/components/layout/AppHeader';
import { StudentForm, type StudentFormLabels } from '@/components/students/StudentForm';
import { PageContainer } from '@/components/ui/PageContainer';
import { requireUser } from '@/lib/auth/auth';
import { getMyClass } from '@/lib/classes/classes';
import { parseUuid } from '@/lib/shared/ids';
import { getParentContacts } from '@/lib/students/parent-contacts';

export default async function EditStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const id = parseUuid((await params).id);
  if (!id) notFound();
  const { supabase } = await requireUser();
  const myClass = await getMyClass();
  if (!myClass || myClass.role !== 'owner') notFound();

  const { data: student, error } = await supabase.from('enrollments')
    .select('id, display_name, batch_id, group_id, status')
    .eq('id', id).eq('class_id', myClass.id).neq('status', 'revoked').maybeSingle();
  if (error) throw new Error('could not load student');
  if (!student) notFound();
  const [contact] = await getParentContacts(supabase, myClass.id, [id]);

  const { data: batches, error: batchError } = await supabase.from('batches')
    .select('id, name, archived_at').eq('class_id', myClass.id).order('created_at', { ascending: true });
  if (batchError) throw new Error('could not load batches');
  const { data: groups, error: groupError } = await supabase.from('student_groups').select('id, name')
    .eq('class_id', myClass.id).is('archived_at', null).order('name');
  if (groupError) throw new Error('Could not load groups');
  const g = await getTranslations('Groups');
  const availableBatches = (batches ?? []).filter(b => !b.archived_at || b.id === student.batch_id);

  const t = await getTranslations('Students');
  const profile = await getTranslations('StudentProfile');
  const errorKeys = [
    'name_required', 'name_too_long', 'name_invalid', 'parent_name_too_long', 'parent_name_invalid',
    'parent_phone_invalid', 'batch_invalid', 'consent_required', 'not_allowed', 'invalid_input', 'unknown',
  ] as const;
  const labels: StudentFormLabels = {
    name: t('fields.name'), parentName: t('fields.parentName'), parentPhone: t('fields.parentPhone'),
    batch: t('fields.batch'), noBatch: t('noBatch'), optional: t('optional'),
    group: g('title'), noGroup: g('none'),
    consent: t('consentText'), submit: profile('saveChanges'), addAnyway: profile('saveAnyway'),
    duplicateTitle: t('duplicateTitle'), duplicateHelp: profile('duplicateHelp'), saving: t('saving'),
    errors: { ...Object.fromEntries(errorKeys.map(k => [k, k === 'not_allowed' ? profile('editNotAllowed') : t(`errors.${k}`)])), group_invalid: g('invalidSelection') },
  };
  return (
    <>
      <AppHeader title={profile('edit')} backHref={`/app/students/${id}`} />
      <PageContainer width="reading" className="page-enter">
        <StudentForm key={id} title={profile('edit')} action={updateStudent.bind(null, id)} labels={labels} batches={availableBatches} groups={groups ?? []}
          initialValues={{
            name: student.display_name, parentName: contact?.parent_name ?? '',
            parentPhone: contact?.parent_phone ?? '', batchId: student.batch_id ?? '', groupId: student.group_id ?? '',
          }} />
      </PageContainer>
    </>
  );
}
