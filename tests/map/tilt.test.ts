import { describe, expect, it } from 'vitest'
import { storedTilt, storeTilt, viewFor } from '../../src/map/tilt.ts'

const memory = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as unknown as Storage
}

describe('map tilt', () => {
  it('is flat and north-up unless the rider tilts it', () => {
    expect(storedTilt(memory())).toBe(false)
    expect(viewFor(false)).toEqual({ pitch: 0, bearing: 0 })
    expect(viewFor(true)).toEqual({ pitch: 55, bearing: -17 })
  })

  it('remembers the choice for next time', () => {
    const s = memory()
    storeTilt(true, s)
    expect(storedTilt(s)).toBe(true)
    storeTilt(false, s)
    expect(storedTilt(s)).toBe(false)
  })

  it('stays flat when storage is blocked', () => {
    const blocked = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } } as unknown as Storage
    expect(() => storeTilt(true, blocked)).not.toThrow()
    expect(storedTilt(blocked)).toBe(false)
  })
})
