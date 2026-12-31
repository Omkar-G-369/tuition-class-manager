// Builds the message text sent to a device. Pure, so it can be tested.
//
// PRIVACY: the payload is encrypted, but it still passes through Google's / Apple's / Mozilla's servers, so it
// carries no student names or phone numbers. Only short generic text; the app shows the details after the tap.

export type PushPayload = { title: string; body: string; url: string; tag?: string };

const CONTROL = /[\u0000-\u001f\u007f]/g;
// only paths inside the signed-in area, with plain characters
const SAFE_URL = /^\/app(\/[A-Za-z0-9._~-]+)*(\?[A-Za-z0-9=&_.%-]*)?$/;

const clean = (v: string, max: number) => v.replace(CONTROL, ' ').trim().slice(0, max);

export function buildPayload(input: PushPayload): string {
  // "/app/../login" would pass the pattern above but climbs out of /app, so a segment made only of dots is refused
  const ok = SAFE_URL.test(input.url) && input.url.length <= 200 && !/\/\.+(?=\/|\?|$)/.test(input.url);
  const url = ok ? input.url : '/app';
  const tag = input.tag && /^[A-Za-z0-9_-]{1,80}$/.test(input.tag) ? input.tag : undefined;
  return JSON.stringify({ title: clean(input.title, 80), body: clean(input.body, 200), url, ...(tag ? { tag } : {}) });
}

/** Fills {name} placeholders. Unknown placeholders are left out, values are cleaned and cut to 40 characters. */
export function fillTemplate(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_m, key: string) =>
    key in values ? clean(String(values[key]), 40) : '',
  );
}
