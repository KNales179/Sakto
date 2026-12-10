import { describe, expect, it } from 'vitest'
import { markTourSeen, placeBubble, TOUR, tourSeen } from '../../src/app/tour.ts'

const view = { w: 360, h: 740 }
const bubble = { w: 320, h: 180 }

describe('tour bubble placement', () => {
  it('sits in the middle when the step points at nothing', () => {
    expect(placeBubble(null, bubble, view)).toEqual({ left: 20, top: 280, side: 'center' })
  })

  it('goes below a target near the top, centred on it but kept on screen', () => {
    const p = placeBubble({ left: 300, top: 12, width: 44, height: 44 }, bubble, view)
    expect(p.side).toBe('below')
    expect(p.top).toBe(12 + 44 + 16)
    expect(p.left).toBe(360 - 320 - 12) // pushed back inside the right edge
  })

  it('goes above a target near the bottom', () => {
    const p = placeBubble({ left: 16, top: 600, width: 328, height: 100 }, bubble, view)
    expect(p.side).toBe('above')
    expect(p.top).toBe(600 - 16 - 180)
    expect(p.left).toBe(20)
  })

  it('never leaves the screen when neither side has room', () => {
    const p = placeBubble({ left: 0, top: 200, width: 360, height: 400 }, bubble, { w: 360, h: 640 })
    expect(p.top).toBeGreaterThanOrEqual(12)
    expect(p.top + bubble.h).toBeLessThanOrEqual(640 - 12)
  })
})

describe('the tour', () => {
  it('starts and ends with a card in the middle, and points at the map screen in between', () => {
    expect(TOUR[0].target).toBeNull()
    expect(TOUR.at(-1)!.target).toBeNull()
    expect(TOUR.slice(1, -1).map((s) => s.target)).toEqual(['location', 'fields', 'meter', 'tilt', 'settings'])
  })

  it('is offered once per phone', () => {
    const m = new Map<string, string>()
    const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as unknown as Storage
    expect(tourSeen(s)).toBe(false)
    markTourSeen(s)
    expect(tourSeen(s)).toBe(true)
  })
})
