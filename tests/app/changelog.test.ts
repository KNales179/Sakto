import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { APP_VERSION, markVersionSeen, RELEASES, releasesOnOpen, unseenReleases } from '../../src/app/changelog.ts'

function memory(init: Record<string, string> = {}): Storage {
  const m = new Map(Object.entries(init))
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
    key: (i) => [...m.keys()][i] ?? null,
    get length() {
      return m.size
    },
  }
}

describe('release notes', () => {
  it('the newest release is the app version, and package.json says the same', () => {
    expect(APP_VERSION).toBe(RELEASES[0].version)
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }
    expect(pkg.version).toBe(APP_VERSION)
  })

  it('lists releases newest first with unique versions, each written in both languages', () => {
    const versions = RELEASES.map((r) => r.version)
    expect(new Set(versions).size).toBe(versions.length)
    const num = (v: string) => v.split('.').map(Number)
    for (let i = 1; i < RELEASES.length; i++) {
      const [a, b] = [num(RELEASES[i - 1].version), num(RELEASES[i].version)]
      expect(a[0] * 1e6 + a[1] * 1e3 + a[2]).toBeGreaterThan(b[0] * 1e6 + b[1] * 1e3 + b[2])
    }
    for (const r of RELEASES) {
      expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(r.highlights.length).toBeGreaterThan(0)
      for (const text of [r.title, ...r.highlights.flatMap((h) => [h.title, h.body])]) {
        expect(text.en.trim()).not.toBe('')
        expect(text.fil.trim()).not.toBe('')
      }
    }
  })
})

describe("what's new after an update", () => {
  it('shows nothing once the current version has been seen', () => {
    const s = memory()
    markVersionSeen(s)
    expect(unseenReleases(s)).toEqual([])
  })

  it('shows every release newer than the last one seen, newest first', () => {
    const oldest = RELEASES[RELEASES.length - 1].version
    const missed = unseenReleases(memory({ 'sakto.seenVersion': oldest }))
    expect(missed.map((r) => r.version)).toEqual(RELEASES.slice(0, -1).map((r) => r.version))
  })

  it('shows just the current release to someone who used Sakto before release notes existed', () => {
    expect(unseenReleases(memory())).toEqual([RELEASES[0]])
    expect(unseenReleases(memory({ 'sakto.seenVersion': '0.0.1' }))).toEqual([RELEASES[0]])
  })

  it('a brand-new rider gets the welcome card, not release notes, and starts on the current version', () => {
    const s = memory()
    expect(releasesOnOpen(s, false)).toEqual([])
    expect(unseenReleases(s)).toEqual([])
  })

  it('a rider who has had the welcome gets whatever they missed', () => {
    expect(releasesOnOpen(memory(), true)).toEqual([RELEASES[0]])
  })
})
