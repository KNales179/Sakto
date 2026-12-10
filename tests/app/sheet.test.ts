import { describe, expect, it } from 'vitest'
import { stageAfterDrag, stageStep, storedStage, storeStage } from '../../src/app/sheet.ts'

const memory = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init))
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as unknown as Storage
}

describe('the fare sheet has three sizes', () => {
  it('starts full, and remembers the size the rider leaves it at', () => {
    const s = memory()
    expect(storedStage(s)).toBe('full')
    storeStage('small', s)
    expect(storedStage(s)).toBe('small')
  })
  it('keeps the old folded-details choice as the middle size', () => {
    expect(storedStage(memory({ 'sakto.fare-details': 'hidden' }))).toBe('less')
    expect(storedStage(memory({ 'sakto.fare-details': 'shown' }))).toBe('full')
  })
  it('is full when storage is blocked or holds junk', () => {
    const blocked = { getItem: () => { throw new Error('x') }, setItem: () => { throw new Error('x') } } as unknown as Storage
    expect(storedStage(blocked)).toBe('full')
    expect(() => storeStage('less', blocked)).not.toThrow()
    expect(storedStage(memory({ 'sakto.sheet': 'huge' }))).toBe('full')
  })
  it('steps one size at a time and stops at either end', () => {
    expect(stageStep('full', 'smaller')).toBe('less')
    expect(stageStep('less', 'smaller')).toBe('small')
    expect(stageStep('small', 'smaller')).toBe('small')
    expect(stageStep('small', 'bigger')).toBe('less')
    expect(stageStep('full', 'bigger')).toBe('full')
  })
  it('a short drag snaps back; a drag down shrinks it, a drag up grows it', () => {
    expect(stageAfterDrag('full', 20, 0)).toBe('full')
    expect(stageAfterDrag('full', 90, 0)).toBe('less')
    expect(stageAfterDrag('full', 260, 0)).toBe('small')
    expect(stageAfterDrag('small', -90, 0)).toBe('less')
    expect(stageAfterDrag('small', -260, 0)).toBe('full')
  })
  it('a quick flick counts even when it is short', () => {
    expect(stageAfterDrag('full', 25, 0.8)).toBe('less')
    expect(stageAfterDrag('less', -25, -0.8)).toBe('full')
  })
})
