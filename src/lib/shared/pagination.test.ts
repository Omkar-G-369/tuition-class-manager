import { describe, expect, it } from 'vitest';
import { MAX_PAGE, PAGE_SIZE, clampPage, pageHref, pageRange, parsePage, totalPages } from './pagination';

describe('parsePage', () => {
  it('reads normal page numbers', () => {
    expect(parsePage('1')).toBe(1);
    expect(parsePage('2')).toBe(2);
    expect(parsePage('10000')).toBe(MAX_PAGE);
  });
  it('takes the first value when the address bar repeats the parameter', () => {
    expect(parsePage(['3', '9'])).toBe(3);
  });
  for (const bad of ['0', '-1', '1.5', '1e3', ' 2', '2 ', '+2', '0x10', '10001', '99999', '123456', '', 'abc', '2; drop', '٣', undefined, null, 2, {}, [], [null]]) {
    it(`means page 1: ${JSON.stringify(bad)}`, () => {
      expect(parsePage(bad)).toBe(1);
    });
  }
});

describe('totalPages', () => {
  it('rounds up', () => {
    expect(totalPages(1)).toBe(1);
    expect(totalPages(PAGE_SIZE)).toBe(1);
    expect(totalPages(PAGE_SIZE + 1)).toBe(2);
    expect(totalPages(PAGE_SIZE * 3)).toBe(3);
    expect(totalPages(41, 20)).toBe(3);
  });
  it('still has one page when the list is empty or the count is odd', () => {
    for (const c of [0, -5, NaN, Infinity]) expect(totalPages(c)).toBe(1);
  });
});

describe('clampPage', () => {
  it('keeps a page that exists', () => {
    expect(clampPage(2, 5)).toBe(2);
  });
  it('pulls a page past the end back to the last page', () => {
    expect(clampPage(99, 5)).toBe(5);
  });
  it('never goes below 1, even when there are no pages', () => {
    expect(clampPage(0, 5)).toBe(1);
    expect(clampPage(-3, 5)).toBe(1);
    expect(clampPage(4, 0)).toBe(1);
  });
});

describe('pageRange', () => {
  it('counts from 0 and includes both ends', () => {
    expect(pageRange(1, 20)).toEqual({ from: 0, to: 19 });
    expect(pageRange(2, 20)).toEqual({ from: 20, to: 39 });
    expect(pageRange(3, 10)).toEqual({ from: 20, to: 29 });
  });
  it('pages never overlap and leave no gap', () => {
    for (let p = 1; p < 6; p++) expect(pageRange(p + 1).from).toBe(pageRange(p).to + 1);
  });
  it('treats a bad page as page 1', () => {
    expect(pageRange(0)).toEqual(pageRange(1));
    expect(pageRange(-4)).toEqual(pageRange(1));
  });
});

describe('pageHref', () => {
  it('keeps the first page address clean', () => {
    expect(pageHref('/app/students', 1)).toBe('/app/students');
    expect(pageHref('/app/students', 0)).toBe('/app/students');
  });
  it('adds the page number after that', () => {
    expect(pageHref('/app/students', 2)).toBe('/app/students?page=2');
  });
});