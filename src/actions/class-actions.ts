"use server"

import { parseCreateClass } from "@/lib/classes/class-schemas"
import { classErrorCode } from "@/lib/classes/class-errors"
import { redirect } from "next/navigation"
import { requireUser } from "@/lib/auth/auth"

export const createClass = async(formData: FormData) => {
    const { supabase } = await requireUser();

    const parsed = parseCreateClass({
        name: formData.get('name'),
    });

    if(!parsed.ok) {
        const code = parsed.errors.name ?? 'name_invalid';
        return redirect(`/app/new-class?error=${code}`);
    }

    const { error } = await supabase.rpc('create_class', {
        p_name: parsed.data.name
    });

    if(error) {
        const code = classErrorCode(error)
        redirect(code === 'not_signed_in' ? '/login' : `/app/new-class?error=${code}`);
    }

    redirect('/app/class');
}