import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { inviteStatus, type InviteStatus } from './invite-status';
import { pageRange, PAGE_SIZE } from '../shared/pagination';

export type TeamInvite = { id: string; email: string; status: InviteStatus; expiresAt: string };
export type TeamMember = { userId: string; joinedAt: string; name: string | null; phone: string | null; email: string | null };

export async function countTeachers(db: SupabaseClient, classId: string) {
  const { count, error } = await db.from('members').select('user_id', { count: 'exact', head: true })
    .eq('class_id', classId).eq('role', 'teacher').is('removed_at', null);
  if (error) throw new Error('Could not count teachers');
  return count ?? 0;
}

export async function loadTeam(db: SupabaseClient, classId: string, page: number) {
  const { from, to } = pageRange(page, PAGE_SIZE);
  const [invites, members] = await Promise.all([
    db.from('teacher_invites').select('id, email, expires_at, used_at, revoked_at')
      .eq('class_id', classId).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(10),
    db.from('members').select('user_id, created_at').eq('class_id', classId).eq('role', 'teacher')
      .is('removed_at', null).order('created_at').order('user_id').range(from, to),
  ]);
  if (invites.error || members.error) throw new Error('Could not load team');
  const rows = members.data ?? [];
  const ids = rows.map(row => row.user_id as string);
  const profiles = ids.length ? await db.from('profiles').select('user_id, display_name, phone, email').in('user_id', ids) : null;
  if (profiles?.error) throw new Error('Could not load teacher profiles');
  const byId = new Map((profiles?.data ?? []).map(p => [p.user_id, p]));
  return {
    invites: (invites.data ?? []).map(r => ({ id: r.id, email: r.email, status: inviteStatus(r, Date.now()), expiresAt: r.expires_at })),
    teachers: rows.map((r): TeamMember => ({ userId: r.user_id, joinedAt: r.created_at,
      name: byId.get(r.user_id)?.display_name ?? null, phone: byId.get(r.user_id)?.phone ?? null, email: byId.get(r.user_id)?.email ?? null })),
  };
}

export async function findTeacher(db: SupabaseClient, classId: string, userId: string) {
  const { data, error } = await db.from('members').select('user_id, created_at').eq('class_id', classId)
    .eq('user_id', userId).eq('role', 'teacher').is('removed_at', null).maybeSingle();
  if (error) throw new Error('Could not load teacher');
  if (!data) return null;
  const [number, profile] = await Promise.all([
    db.from('members').select('user_id', { count: 'exact', head: true }).eq('class_id', classId)
      .eq('role', 'teacher').is('removed_at', null).lte('created_at', data.created_at),
    db.from('profiles').select('user_id, display_name, phone, email').eq('user_id', userId).maybeSingle(),
  ]);
  if (number.error || profile.error) throw new Error('Could not load teacher details');
  return { ...data, number: number.count ?? 1, profile: profile.data };
}