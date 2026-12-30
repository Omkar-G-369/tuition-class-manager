import { AppHeader } from '@/components/layout/AppHeader';

import { createBatch } from "@/actions/batch-actions";
import { BatchForm } from "@/components/BatchForm";
import { parseBatchFormError } from "@/lib/classes/batch-schemas";
import { getMyClass } from "@/lib/classes/classes"
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";

type Props = { searchParams: Promise<{ error?: string | string[] }> }

export default async function NewBatchPage({ searchParams }: Props) {

    const myClass = await getMyClass();
    if(myClass?.role !== 'owner') redirect('/app/batches');
    const error = parseBatchFormError((await searchParams).error);
    const t = await getTranslations("Batches");

  return (
    <>
    <AppHeader title={t('add')} backHref="/app/batches" />
    <main className="mx-auto w-full max-w-xl py-8 px-4 flex flex-col gap-5">
        <BatchForm error={error} action={createBatch} submitLabel={t('save')} />
    </main>
    </>
  )
}