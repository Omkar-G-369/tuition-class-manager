import 'server-only'
import { requireUser } from '../auth/auth'
import { cache } from 'react'
import { timed } from '@/lib/dev/timing'

export type MyClass = {
    id: string,
    name: string,
    role: 'owner' | 'teacher';
};

export const getMyClass = cache(() => timed('getMyClass', async (): Promise<MyClass | null> => {
    const { supabase, user } = await requireUser();

    const { data, error } = await supabase
        .from('classes')
        .select('id, name, members!inner(role)')
        .eq('members.user_id', user.id)
        .is('members.removed_at', null)
        .order('created_at', { ascending: true })
        .limit(1)

        if(error) throw new Error('could not load your class');
        if(!data || data.length === 0) return null;

        const row = data[0];
        const member = row?.members?.[0];
        if(!row || !member) return null;

        return { id: row.id, name: row.name, role: member.role }
}));
