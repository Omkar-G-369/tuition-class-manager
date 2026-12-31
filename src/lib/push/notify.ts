import 'server-only'
import { buildPayload, fillTemplate } from './push-payload'
import { sendPush, type PushTarget } from './send-push';
import type { SupabaseClient } from '@supabase/supabase-js';

const MESSAGES = {
    en: () => import('../../../messages/en.json'),
    mr: () => import('../../../messages/mr.json'),
    hi: () => import('../../../messages/hi.json')
} as const;

type Lang = keyof typeof MESSAGES;
const isLang = (v: unknown): v is Lang => v === 'en' || v === 'mr' || v === 'hi';

type PushTexts = { attendanceTitle?: string; attendanceBody?: string };

export async function notifyOwnersAttendanceSaved(a: {
    supabase: SupabaseClient;
    classId: string;
    batchId: string;
    sessionId: string;
    date: string;
    absent: number;
}): Promise<void> {
    try{
        const [targets, batch, settings] = await Promise.all([
            a.supabase.rpc('push_targets_owners', { p_class: a.classId }),
            a.supabase.from('batches').select('name').eq('class_id', a.classId).eq('id', a.batchId).maybeSingle(),
            a.supabase.from('class_settings').select('default_language').eq('class_id', a.classId).maybeSingle(),
        ]);


        if(targets.error || !Array.isArray(targets.data) || targets.data.length === 0) return;

        const list = (targets.data as Partial<PushTarget>[]).filter(
      (t): t is PushTarget => typeof t.endpoint === 'string' && typeof t.p256dh === 'string' && typeof t.auth_secret === 'string',
    );

    if(list.length === 0) return;

    const lang: Lang = isLang(settings.data?.default_language) ? settings.data.default_language : 'en';

    const texts = ((await MESSAGES[lang]()).default as { push?: PushTexts }).push ?? {};
    const values = { batch: batch.data?.name ?? '', absent: a.absent };

    await sendPush(
        list,
        buildPayload({
            title: texts.attendanceTitle ?? 'Attendance saved',
            body: fillTemplate(texts.attendanceBody ?? '{batch}: {absent} absent', values ),
            url: `/app/attendance/${a.batchId}/${a.sessionId}?date=${a.date}`,
            tag: `att-${a.sessionId}-${a.date}`,
        }),
    );
    } catch {

    }
}