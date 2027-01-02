// What a person chose to receive. Names match the three events in migration 10.
export type PushPrefs = { attendance: boolean; joined: boolean; assigned: boolean };
export const DEFAULT_PREFS: PushPrefs = { attendance: true, joined: true, assigned: true };

/** From the form / browser: exactly three real booleans, nothing else. */
export function parsePushPrefs(input: unknown): PushPrefs | null {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return null;
  const r = input as Record<string, unknown>;
  const keys = Object.keys(r);
  if (keys.length !== 3) return null;
  if (typeof r.attendance !== 'boolean' || typeof r.joined !== 'boolean' || typeof r.assigned !== 'boolean') return null;
  return { attendance: r.attendance, joined: r.joined, assigned: r.assigned };
}

/** From the database row (push_preferences). No row, or a broken value, means "on": the default. */
export function prefsFromRow(row: unknown): PushPrefs {
  if (typeof row !== 'object' || row === null) return { ...DEFAULT_PREFS };
  const r = row as Record<string, unknown>;
  return {
    attendance: typeof r.attendance_saved === 'boolean' ? r.attendance_saved : true,
    joined: typeof r.teacher_joined === 'boolean' ? r.teacher_joined : true,
    assigned: typeof r.assigned_to_you === 'boolean' ? r.assigned_to_you : true,
  };
}

