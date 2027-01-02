import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { buildPayload, fillTemplate, type PushPayload } from './push-payload';
import { parsePushTargets } from './push-targets';
import { sendPush } from './send-push';

// Static imports, so the bundler includes the files. Same three languages as the rest of the app.
const MESSAGES = {
  en: () => import('../../../messages/en.json'),
  mr: () => import('../../../messages/mr.json'),
  hi: () => import('../../../messages/hi.json'),
} as const;
type Lang = keyof typeof MESSAGES;
const isLang = (v: unknown): v is Lang => v === 'en' || v === 'mr' || v === 'hi';

type PushTexts = Partial<
  Record<
    | 'attendanceTitle' | 'attendanceBody' | 'teacherJoinedTitle' | 'teacherJoinedBody'
    | 'assignedTitle' | 'assignedBatchesBody' | 'assignedTimetableBody',
    string
  >
>;

// The texts use the class's default language (the same choice the rest of the class already sees).
async function loadTexts(supabase: SupabaseClient, classId: string): Promise<PushTexts> {
  const { data } = await supabase.from('class_settings').select('default_language').eq('class_id', classId).maybeSingle();
  const lang: Lang = isLang(data?.default_language) ? data.default_language : 'en';
  return ((await MESSAGES[lang]()).default as { Push?: PushTexts }).Push ?? {};
}

// PRIVACY: the texts have no student names and no teacher names, only generic words and counts.
// EVERY function below is meant to run inside after() so the person acting never waits, and NEVER throws:
// a notification is a bonus. Nothing is logged, the error text could contain personal data.

/** A teacher saved attendance -> the owners who want "attendance_saved". */
export async function notifyOwnersAttendanceSaved(a: {
  supabase: SupabaseClient; classId: string; batchId: string; sessionId: string; date: string; absent: number;
}): Promise<void> {
  try {
    const [targets, batch, texts] = await Promise.all([
      a.supabase.rpc('push_targets_owners', { p_class: a.classId, p_event: 'attendance_saved' }),
      a.supabase.from('batches').select('name').eq('class_id', a.classId).eq('id', a.batchId).maybeSingle(),
      loadTexts(a.supabase, a.classId),
    ]);
    const list = targets.error ? [] : parsePushTargets(targets.data);
    if (list.length === 0) return;
    await sendPush(list, buildPayload({
      title: texts.attendanceTitle ?? 'Attendance saved',
      body: fillTemplate(texts.attendanceBody ?? '{batch}: {absent} absent', { batch: batch.data?.name ?? '', absent: a.absent }),
      url: `/app/attendance/${a.batchId}/${a.sessionId}?date=${a.date}`,
      // same tag = the phone REPLACES the earlier notification instead of stacking one per saved page
      tag: `att-${a.sessionId}-${a.date}`,
    }));
  } catch {
    // see the note above
  }
}

/** A teacher accepted an invitation -> the owners who want "teacher_joined". */
export async function notifyOwnersTeacherJoined(a: { supabase: SupabaseClient; classId: string }): Promise<void> {
  try {
    const [targets, texts] = await Promise.all([
      a.supabase.rpc('push_targets_owners', { p_class: a.classId, p_event: 'teacher_joined' }),
      loadTexts(a.supabase, a.classId),
    ]);
    const list = targets.error ? [] : parsePushTargets(targets.data);
    if (list.length === 0) return;
    await sendPush(list, buildPayload({
      title: texts.teacherJoinedTitle ?? 'New teacher',
      body: texts.teacherJoinedBody ?? 'A teacher joined your class.',
      url: '/app/team',
      tag: `joined-${a.classId}`,
    }));
  } catch {
    // see the note above
  }
}

/** The owner changed a teacher's batches or timetable -> that teacher, if they want "assigned_to_you". */
export async function notifyTeacherAssigned(a: {
  supabase: SupabaseClient; classId: string; teacherId: string; kind: 'batches' | 'timetable';
}): Promise<void> {
  try {
    const [targets, texts] = await Promise.all([
      a.supabase.rpc('push_targets_user', { p_class: a.classId, p_user: a.teacherId, p_event: 'assigned_to_you' }),
      loadTexts(a.supabase, a.classId),
    ]);
    const list = targets.error ? [] : parsePushTargets(targets.data);
    if (list.length === 0) return;
    const payload: PushPayload = {
      title: texts.assignedTitle ?? 'Your classes changed',
      body: a.kind === 'batches'
        ? texts.assignedBatchesBody ?? 'Your batches were updated.'
        : texts.assignedTimetableBody ?? 'Your timetable was updated.',
      url: '/app/timetable',
      tag: `assigned-${a.teacherId}`, // several changes in a row show as one notification
    };
    await sendPush(list, buildPayload(payload));
  } catch {
    // see the note above
  }
}
