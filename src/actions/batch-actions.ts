'use server';

import { requireUser } from "@/lib/auth/auth";
import { batchDbErrorCode, parseBatch } from "@/lib/classes/batch-schemas";
import { getMyClass } from "@/lib/classes/classes";
import { parseUuid } from "@/lib/shared/ids";
import { redirect } from "next/navigation";
import { requireOwnerClass } from "./shared/AuthorizedClass";


const readBatchForm = (formData: FormData) => {
    return {
        name: formData.get('name'),
        subject: formData.get('subject'),
        standard: formData.get('standard'),
        timing: formData.get('timing'),
    };
};


export const createBatch = async(formData: FormData) => {
    const { supabase, myClass } = await requireOwnerClass();

    const parsed = parseBatch(readBatchForm(formData));
    if(!parsed.ok) redirect(`/app/batches/new?error=${parsed.error}`);

    const { error } = await supabase.from('batches').insert({ class_id: myClass.id, ...parsed.data });

    if(error) redirect(`/app/batches/new?error=${batchDbErrorCode(error)}`)
}


export const updateBatches = async(formData: FormData) => {
    const { supabase, myClass } = await requireOwnerClass();

    const id = parseUuid(formData.get('id'));
    if(!id) redirect('/app/batches');

    const parsed = parseBatch(readBatchForm(formData));
    if(!parsed.ok) redirect(`/app/batches/${id}?error=${parsed.error}`);

    const { data, error } = await supabase
        .from('batches')
        .update({
            name: parsed.data.name,
            subject: parsed.data.subject ?? null,
            standard: parsed.data.standard ?? null,
            timing: parsed.data.timing ?? null,
        })
        .eq('id', id)
        .eq('class_id', myClass.id)
        .select('id');

    if(error) redirect(`/app/batches/${id}?error=${batchDbErrorCode(error)}`);

    if(!data || data.length === 0) redirect(`/app/batches/${id}?error=not_allowed`);

    redirect('/app/batches');
}

export const setBatchArchived = async (formData: FormData) => {
    const { supabase, myClass } = await requireOwnerClass();

    const id = parseUuid(formData.get('id'));
    if(!id) redirect(`/app/batches`);

    const archive = formData.get('archive') === 'true';

    const { data, error } = await supabase
        .from('batches')
        .update({
            archived_at: archive ? new Date().toISOString() : null
        })
        .eq('id', id)
        .eq('class_id', myClass.id)
        .select('id');

    if(error || !data || data.length === 0) redirect(`/app/batches/${id}?error=${ error ? batchDbErrorCode(error) : 'not_allowed' }`);

    redirect('/app/batches');
} 