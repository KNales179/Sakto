import { describe, expect, it } from 'vitest'
import { followOffset } from '../../src/map/frame.ts'

describe('followOffset', () => {
  // During a trip the sheet covers the bottom of the map; the rider's position belongs in the middle of what's left.
  it('moves the followed point up by half of what the sheet covers', () => {
    expect(followOffset(370)).toEqual([0, -185])
  })
  it('leaves it in the middle with nothing covering the map', () => {
    expect(followOffset(0)).toEqual([0, 0])
  })
})
