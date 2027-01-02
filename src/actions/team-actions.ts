'use server'

import { requireUser } from "@/lib/auth/auth"
import { getMyClass } from "@/lib/classes/classes";
import { getPublicEnv } from "@/lib/security/env";
import { INVITE_COOKIE, inviteCookieOptions } from "@/lib/team/invite-cookie";
import { InviteFormState } from "@/lib/team/invite-form-state";
import { inviteClaimErrorCode, inviteCreateErrorCode, parseClaimResult, parseCreateInviteResult } from "@/lib/team/invite-rpc";
import { inviteLink, parseInviteEmail, parseInviteToken } from "@/lib/team/invite-schemas";
import { cookies } from "next/headers";
import { after } from "next/server";
import { notifyOwnersTeacherJoined, notifyTeacherAssigned } from "@/lib/push/notify";
import { redirect } from "next/navigation";
import { parseUuid } from '@/lib/shared/ids';
import { revokeInviteErrorCode } from '@/lib/team/invite-revoke';
import { diffAssignments, parseBatchSelection, removeTeacherErrorCode } from '@/lib/team/teacher-rules';

async function requireOwnerClass() {
    const { supabase } = await requireUser();
    const myClass = await getMyClass();

    if(!myClass) redirect('/app/new-class');
    if(myClass.role !== 'owner') redirect('/app/more');

    return { supabase, myClass };
}

export async function revokeInvite(formData: FormData) {
  const { supabase, myClass } = await requireOwnerClass();
  const id = parseUuid(formData.get('inviteId'));
  if (!id) redirect('/app/team?error=not_found');
  const { error } = await supabase.rpc('revoke_teacher_invite', { p_class: myClass.id, p_invite: id });
  if (error) {
    const code = revokeInviteErrorCode(error);
    if (code === 'not_signed_in') redirect('/login');
    redirect(`/app/team?error=${code}`);
  }
  redirect('/app/team');
}

export async function setTeacherBatches(formData: FormData) {
    const { supabase, myClass } = await requireOwnerClass();
    const { user } = await requireUser();
    const target = formData.get('target') === 'me' ? user.id : parseUuid(formData.get('target'));
    const wanted = parseBatchSelection(formData.getAll('batchId'));
    if (!target || !wanted) redirect('/app/team?error=not_allowed');
    const back = target === user.id ? '/app/team/me' : `/app/team/${target}`;
    const { data: member, error: memberError } = await supabase.from('members').select('role')
      .eq('class_id', myClass.id).eq('user_id', target).is('removed_at', null).maybeSingle();
    if (memberError || !member || (target === user.id ? member.role !== 'owner' : member.role !== 'teacher'))
      redirect('/app/team?error=not_allowed');
    const [batches, current] = await Promise.all([
      supabase.from('batches').select('id, archived_at').eq('class_id', myClass.id),
      supabase.from('batch_assignments').select('batch_id').eq('class_id', myClass.id).eq('user_id', target),
    ]);
    if (batches.error || current.error) redirect(`${back}?error=unknown`);
    const existing = (current.data ?? []).map(r => r.batch_id as string);
    const allowed = new Map((batches.data ?? []).map(b => [b.id as string, b.archived_at]));
    if (wanted.some(id => !allowed.has(id) || (allowed.get(id) && !existing.includes(id)))) redirect(`${back}?error=batch_invalid`);
    const { toAdd, toRemove } = diffAssignments(existing, wanted);
    if (toAdd.length) {
      const { error } = await supabase.from('batch_assignments').insert(toAdd.map(batch_id => ({ class_id: myClass.id, user_id: target, batch_id })));
      if (error) redirect(`${back}?error=unknown`);
    }
    if (toRemove.length) {
      const { error } = await supabase.from('batch_assignments').delete().eq('class_id', myClass.id).eq('user_id', target).in('batch_id', toRemove);
      if (error) redirect(`${back}?error=unknown`);
    }
    // a teacher is told only about changes to THEIR batches, and only when something was really added
    if (toAdd.length && target !== user.id) {
      after(() => notifyTeacherAssigned({ supabase, classId: myClass.id, teacherId: target, kind: 'batches' }));
    }
    redirect(`${back}?saved=1`);
}

export async function removeTeacher(formData: FormData) {
    const { supabase, myClass } = await requireOwnerClass();
    const { user } = await requireUser();
    const target = parseUuid(formData.get('userId'));
    if (!target || target === user.id) redirect('/app/team?error=not_allowed');
    const { error } = await supabase.rpc('remove_teacher', { p_class: myClass.id, p_user: target });
    if (error) {
      const code = removeTeacherErrorCode(error);
      if (code === 'not_signed_in') redirect('/login');
      redirect(`/app/team?error=${code}`);
    }
    redirect('/app/team');
}

export async function createTeacherInvite(_previous: InviteFormState, formData: FormData) : Promise<InviteFormState> {
    const { supabase, myClass } = await requireOwnerClass();

    const typed = formData.get('email');
    const email = parseInviteEmail(typed);
    const shown = typeof typed === 'string' ? typed.slice(0, 254) : '';
    if(!email.ok) return { error: email.error, email: shown, link: null };

    const { data, error } = await supabase.rpc('create_teacher_invite', {
        p_class: myClass.id, p_email: email.email
    });

    if(error) return { error: inviteCreateErrorCode(error), email: email.email, link: null };

    const created = parseCreateInviteResult(data);
    const link = created ? inviteLink(getPublicEnv().siteOrigin, created.token) : null

    if(!link) return { error: 'unknown', email: email.email, link: null };

    return { error: null, email: '', link };
}

export async function acceptInvite() {
    const { supabase } = await requireUser();

    const jar = await cookies();
    const token = parseInviteToken(jar.get(INVITE_COOKIE)?.value);

    if(!token) redirect('/join/accept');

    const { data, error } = await supabase.rpc('claim_teacher_invite', {
        p_token: token
    });

    if(error) {
        const code = inviteClaimErrorCode(error);
        if(code === 'invalid_invite') {
            jar.set(INVITE_COOKIE, '', { ...inviteCookieOptions, maxAge: 0 });
            redirect('/join/accept?error=invalid_invite');
        }
        redirect('/join/accept?error=unknown');
    }

    const joinedClass = parseClaimResult(data);
    if(!joinedClass) redirect('/join/accept?error=unknown');

    jar.set(INVITE_COOKIE, '', { ...inviteCookieOptions, maxAge: 0 });
    // tell the owners (only those who asked for it); never slows or breaks the join
    after(() => notifyOwnersTeacherJoined({ supabase, classId: joinedClass }));
    redirect('/app');
}
