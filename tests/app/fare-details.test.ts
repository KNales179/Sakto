import { describe, expect, it } from 'vitest'
import { detailsOpen, storeDetailsOpen } from '../../src/app/FareCard.tsx'

const memory = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as unknown as Storage
}

describe('fare details', () => {
  it('are shown until the rider folds them, and stay folded next time', () => {
    const s = memory()
    expect(detailsOpen(s)).toBe(true)
    storeDetailsOpen(false, s)
    expect(detailsOpen(s)).toBe(false)
    storeDetailsOpen(true, s)
    expect(detailsOpen(s)).toBe(true)
  })
  it('are shown when storage is blocked', () => {
    const blocked = { getItem: () => { throw new Error('x') }, setItem: () => { throw new Error('x') } } as unknown as Storage
    expect(() => storeDetailsOpen(false, blocked)).not.toThrow()
    expect(detailsOpen(blocked)).toBe(true)
  })
})
