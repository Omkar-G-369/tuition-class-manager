import { describe, expect, it } from 'vitest';
import { buildPayload, fillTemplate } from './push-payload';

const parse = (s: string) => JSON.parse(s) as { title: string; body: string; url: string; tag?: string };

describe('buildPayload', () => {
  it('keeps a normal in-app link', () => {
    const p = parse(buildPayload({ title: 'Attendance saved', body: '8th: 3 absent', url: '/app/attendance/abc/def?date=2026-12-31', tag: 'att-1' }));
    expect(p.url).toBe('/app/attendance/abc/def?date=2026-12-31');
    expect(p.tag).toBe('att-1');
  });
  it('replaces any link that leaves the signed-in area with /app', () => {
    for (const u of ['https://evil.example', '//evil.example', '/login', '/app/../login', '/app\\evil', 'javascript:alert(1)', '/apple', '/app//evil.example', '/app/x y', '/app/./x', '/app/..', '/app/..?x=1']) {
      expect(parse(buildPayload({ title: 't', body: 'b', url: u })).url, u).toBe('/app');
    }
  });
  it('cuts long text and removes control characters', () => {
    const p = parse(buildPayload({ title: 'a'.repeat(200), body: 'x\ny\u0000z' + 'b'.repeat(500), url: '/app' }));
    expect(p.title.length).toBeLessThanOrEqual(80);
    expect(p.body.length).toBeLessThanOrEqual(200);
    expect(/[\u0000-\u001f]/.test(p.body)).toBe(false);
  });
  it('drops a bad tag', () => {
    expect(parse(buildPayload({ title: 't', body: 'b', url: '/app', tag: 'bad tag!' })).tag).toBe(undefined);
  });
});

describe('fillTemplate', () => {
  it('fills placeholders and cleans the values', () => {
    expect(fillTemplate('{batch}: {absent} absent', { batch: '8th\nStd', absent: 3 })).toBe('8th Std: 3 absent');
  });
  it('leaves unknown placeholders empty and cuts long values', () => {
    expect(fillTemplate('a {nope} b', {})).toBe('a  b');
    expect(fillTemplate('{x}', { x: 'y'.repeat(100) }).length).toBe(40);
  });
});
