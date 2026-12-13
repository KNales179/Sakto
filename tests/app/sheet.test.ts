import { describe, expect, it } from 'vitest'
import { foldsAt, revealOf, stageAtReveal, stageStep, storedStage, storeStage } from '../../src/app/sheet.ts'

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
  // While a finger drags, the sheet opens and folds under it: From and To first, then the details.
  // Here From and To are 100 px tall and the details 200 px, so the sheet can reveal 0 to 300 px.
  it('knows how much each size shows', () => {
    expect(revealOf('small', 100, 200)).toBe(0)
    expect(revealOf('less', 100, 200)).toBe(100)
    expect(revealOf('full', 100, 200)).toBe(300)
  })
  it('opens From and To first, then the details, as the drag goes up', () => {
    expect(foldsAt(0, 100, 200)).toEqual({ fields: 0, details: 0 })
    expect(foldsAt(60, 100, 200)).toEqual({ fields: 60, details: 0 })
    expect(foldsAt(100, 100, 200)).toEqual({ fields: 100, details: 0 })
    expect(foldsAt(180, 100, 200)).toEqual({ fields: 100, details: 80 })
    expect(foldsAt(999, 100, 200)).toEqual({ fields: 100, details: 200 })
    expect(foldsAt(-50, 100, 200)).toEqual({ fields: 0, details: 0 })
  })
  it('lets go at the nearest size', () => {
    expect(stageAtReveal(30, 100, 200, 0)).toBe('small')
    expect(stageAtReveal(70, 100, 200, 0)).toBe('less')
    expect(stageAtReveal(190, 100, 200, 0)).toBe('less')
    expect(stageAtReveal(210, 100, 200, 0)).toBe('full')
  })
  it('a flick carries on to the next size in its direction', () => {
    expect(stageAtReveal(30, 100, 200, -0.8)).toBe('less') // flicked up
    expect(stageAtReveal(120, 100, 200, -0.8)).toBe('full')
    expect(stageAtReveal(280, 100, 200, 0.8)).toBe('less') // flicked down
    expect(stageAtReveal(90, 100, 200, 0.8)).toBe('small')
    expect(stageAtReveal(100, 100, 200, -0.8)).toBe('full') // already at a size: the flick goes past it
    expect(stageAtReveal(100, 100, 200, 0.8)).toBe('small')
  })
  it('when the sheet hits its height limit, sizes past it count as where they show', () => {
    // Room for 150 px: everything fills the sheet at 150, so a finger let go at 140 means everything.
    expect(stageAtReveal(140, 100, 200, 0, 150)).toBe('full')
    expect(stageAtReveal(140, 100, 200, 0)).toBe('less')
    expect(stageAtReveal(110, 100, 200, 0, 150)).toBe('less')
  })
})
