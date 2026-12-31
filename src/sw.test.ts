import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';

// Runs public/sw.js in a fake worker environment and fires fake push / click events at it.
type Listener = (event: unknown) => void;
function loadWorker() {
  const listeners: Record<string, Listener> = {};
  const shown: { title: string; options: { body: string; tag?: string; data: { url: string } } }[] = [];
  const opened: string[] = [];
  const navigated: string[] = [];
  let closed = 0;
  let windows: { url: string; focus: () => Promise<void>; navigate: (u: string) => Promise<void> }[] = [];
  const self = {
    addEventListener: (type: string, fn: Listener) => { listeners[type] = fn; },
    skipWaiting: () => undefined,
    location: { origin: 'https://classpro.example.in' },
    registration: { showNotification: (title: string, options: never) => { shown.push({ title, options }); return Promise.resolve(); } },
    clients: {
      claim: () => Promise.resolve(),
      matchAll: () => Promise.resolve(windows),
      openWindow: (u: string) => { opened.push(u); return Promise.resolve(); },
    },
  };
  vm.runInNewContext(readFileSync(join(process.cwd(), 'public', 'sw.js'), 'utf8'), { self, URL, Promise });
  const waits: Promise<unknown>[] = [];
  const call = (type: string, ev: unknown) => {
    const fn = listeners[type];
    if (!fn) throw new Error(`no ${type} listener`);
    fn(ev);
  };
  const event = (extra: object) => ({ waitUntil: (p: Promise<unknown>) => waits.push(p), ...extra });
  return {
    push: async (payload: unknown, raw = false) => {
      call('push', event({ data: payload === undefined ? null : { json: () => { if (raw) throw new Error('bad json'); return payload; } } }));
      await Promise.all(waits.splice(0));
    },
    click: async (url: unknown) => {
      call('notificationclick', event({ notification: { close: () => { closed++; }, data: url === undefined ? undefined : { url } } }));
      await Promise.all(waits.splice(0));
    },
    setWindows: (w: typeof windows) => { windows = w; },
    shown, opened, navigated, closedCount: () => closed,
  };
}

describe('service worker push handling', () => {
  it('shows the notification with the link inside /app', async () => {
    const w = loadWorker();
    await w.push({ title: 'Attendance saved', body: '8th: 3 absent', url: '/app/attendance/a/b?date=2026-12-31', tag: 'att-1' });
    expect(w.shown.length).toBe(1);
    expect(w.shown[0]?.title).toBe('Attendance saved');
    expect(w.shown[0]?.options.data.url).toBe('/app/attendance/a/b?date=2026-12-31');
    expect(w.shown[0]?.options.tag).toBe('att-1');
  });
  it('still shows a notification when the message is empty or broken (browsers require it)', async () => {
    const w = loadWorker();
    await w.push(undefined);
    await w.push('not json', true);
    expect(w.shown.length).toBe(2);
    expect(w.shown[0]?.title).toBe('ClassPro');
  });
  it('turns any link that leaves /app into /app', async () => {
    const w = loadWorker();
    for (const u of ['https://evil.example', '//evil.example', '/login', '/app/../login', 'javascript:alert(1)', 42]) await w.push({ title: 't', body: 'b', url: u });
    expect(w.shown.every((s) => s.options.data.url === '/app')).toBe(true);
  });
  it('cuts overlong text and ignores a bad tag', async () => {
    const w = loadWorker();
    await w.push({ title: 'a'.repeat(500), body: 'b'.repeat(900), url: '/app', tag: 'bad tag' });
    expect(w.shown[0]?.title.length).toBeLessThanOrEqual(80);
    expect(w.shown[0]?.options.body.length).toBeLessThanOrEqual(200);
    expect(w.shown[0]?.options.tag).toBe(undefined);
  });
});

describe('service worker click handling', () => {
  it('opens a new window inside /app when none is open', async () => {
    const w = loadWorker();
    await w.click('/app/students');
    expect(w.opened).toEqual(['/app/students']);
  });
  it('closes the notification that was tapped', async () => {
    const w = loadWorker();
    await w.click('/app/students');
    expect(w.closedCount()).toBe(1);
  });
  it('opens /app for a hostile link', async () => {
    const w = loadWorker();
    await w.click('https://evil.example');
    await w.click(undefined);
    expect(w.opened).toEqual(['/app', '/app']);
  });
  it('reuses an open app window', async () => {
    const w = loadWorker();
    w.setWindows([{ url: 'https://classpro.example.in/app', focus: () => Promise.resolve(), navigate: (u) => { w.navigated.push(u); return Promise.resolve(); } }]);
    await w.click('/app/team');
    expect(w.navigated).toEqual(['/app/team']);
    expect(w.opened.length).toBe(0);
  });
  it('does not touch windows of another site', async () => {
    const w = loadWorker();
    w.setWindows([{ url: 'https://evil.example/app', focus: () => Promise.resolve(), navigate: (u) => { w.navigated.push(u); return Promise.resolve(); } }]);
    await w.click('/app/team');
    expect(w.navigated.length).toBe(0);
    expect(w.opened).toEqual(['/app/team']);
  });
});
