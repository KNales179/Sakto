import { describe, expect, it } from 'vitest'
import { en } from '../../src/i18n/en.ts'
import { fil } from '../../src/i18n/fil.ts'
import { detectLang, format, formatAway, formatDateTime } from '../../src/i18n/format.ts'

const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

describe('dictionaries', () => {
  it('Filipino has exactly the English keys', () => {
    expect(Object.keys(fil).sort()).toEqual(Object.keys(en).sort())
  })
  it('every {placeholder} appears in both languages', () => {
    for (const k of Object.keys(en) as (keyof typeof en)[]) expect(vars(fil[k]), k).toEqual(vars(en[k]))
  })
  it('no empty strings', () => {
    for (const d of [en, fil]) for (const [k, v] of Object.entries(d)) expect(v.trim(), k).not.toBe('')
  })
  it('the tagline stays Filipino in both', () => {
    expect(en.tagline).toBe('Tamang pamasahe')
    expect(fil.tagline).toBe('Tamang pamasahe')
  })
})

describe('format and detectLang', () => {
  it('fills placeholders', () => {
    expect(format('Downloading {town} · {pct}%', { town: 'Lucena', pct: 62 })).toBe('Downloading Lucena · 62%')
  })
  it('picks Filipino for fil/tl browsers, English otherwise', () => {
    expect(detectLang(['fil-PH'])).toBe('fil')
    expect(detectLang(['tl', 'en'])).toBe('fil')
    expect(detectLang(['en-US'])).toBe('en')
    expect(detectLang([])).toBe('en')
  })
})

describe('formatDateTime', () => {
  // The app's version line: the build's day and Lucena time, so two builds on one day can be told apart.
  it('shows the day and the Manila time', () => {
    const s = formatDateTime('2026-12-09T20:03:00Z', 'en')
    expect(s).toContain('10')
    expect(s).toContain('2026')
    expect(s).toMatch(/4:03/)
  })
})

describe('formatAway', () => {
  // How far a search result is, in a word a rider reads at a glance.
  it('gives metres under a kilometre, to the nearest ten', () => {
    expect(formatAway(347)).toBe('350 m')
    expect(formatAway(994)).toBe('990 m')
  })
  it('never says 0 m', () => {
    expect(formatAway(3)).toBe('10 m')
  })
  it('gives kilometres to one place, then whole kilometres from ten', () => {
    expect(formatAway(996)).toBe('1.0 km')
    expect(formatAway(1234)).toBe('1.2 km')
    expect(formatAway(9940)).toBe('9.9 km')
    expect(formatAway(9960)).toBe('10 km')
    expect(formatAway(12_345)).toBe('12 km')
  })
})
