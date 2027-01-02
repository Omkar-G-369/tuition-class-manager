import { updateBatches } from '@/actions/batch-actions'
import { BatchForm } from '@/components/batches/BatchForm'
import { AppHeader } from '@/components/layout/AppHeader'
import { requireUser } from '@/lib/auth/auth'
import { parseBatchFormError } from '@/lib/classes/batch-schemas'
import { parseUuid } from '@/lib/shared/ids'
import { getMyClass } from '@/lib/classes/classes'
import { getTranslations } from 'next-intl/server'
import { notFound, redirect } from 'next/navigation'
import { PageContainer } from '@/components/ui/PageContainer';

type Props = {
    params: Promise<{ id: string }>
    searchParams: Promise<{ error?: string | string[] }>
}

export default async function EditBatchPage({ params, searchParams }: Props) {

    const { supabase } = await requireUser();
    const myClass = await getMyClass();

    if(myClass?.role !== 'owner') redirect('/app/batches');

    const id = parseUuid((await params).id);
    if(!id) notFound();

    const { data: batch, error: loadError } = await supabase
        .from('batches')
        .select('id, name, subject, standard, timing')
        .eq('id', id)
        .eq('class_id', myClass.id)
        .maybeSingle();

    if(loadError) throw new Error("could not load the batcb");
    if(!batch) notFound()

    const error = parseBatchFormError((await searchParams).error);
    const t = await getTranslations("Batches");

    const values = {
        name: batch?.name || null,
        subject: batch?.subject || null,
        standard: batch?.standard || null,
        timing: batch?.timing || null
    }

  return (
    <>
       <AppHeader title={t('add')} backHref="/app/batches" />
       <PageContainer width="reading" className="page-enter">
           <BatchForm error={error} action={updateBatches} submitLabel={t('edit')} values={values} id={id}  />
       </PageContainer>
    </>
  )
}
