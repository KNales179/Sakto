import { describe, expect, it } from 'vitest'
import { pose, REST_TILT, T_THICK } from '../../src/brand/coin.ts'

describe('coin pose (ported from the brand board)', () => {
  it('rests ₱-face up at 67°', () => {
    const p = pose(REST_TILT)
    expect(p.g).toBe(1)
    expect(p.sy).toBeCloseTo(Math.cos((67 * Math.PI) / 180), 6)
    expect(p.sx).toBe(1)
  })
  it('shows the far face past 90°', () => expect(pose(180).g).toBe(-1))
  it('edge-on, the face is a sliver and the band is the full thickness', () => {
    const p = pose(90)
    expect(p.sy).toBe(0.015)
    expect(p.band[1]).toBeCloseTo(T_THICK, 6)
  })
  it('a full flip lands exactly on the resting pose', () => {
    expect(pose(REST_TILT + 360)).toEqual(pose(REST_TILT))
    expect(pose(REST_TILT + 1080)).toEqual(pose(REST_TILT))
  })
})
