// Each way to go gets its fare tag where it runs apart from the others, never on a stretch they share.
import { describe, expect, it } from 'vitest'
import { distanceToLineM, haversineM } from '../../src/geo/distance.ts'
import { tagPoints } from '../../src/map/route-tags.ts'
import { DLAT, DLON, LAT0, LON0 } from '../routing/fixtures.ts'

// x and y in hundreds of metres from (LON0, LAT0).
const at = (x: number, y: number): [number, number] => [LON0 + x * DLON, LAT0 + y * DLAT]

describe('tagPoints', () => {
  it('puts each tag on its own way, where it is farthest from the others', () => {
    const straight = [at(0, 0), at(2, 0), at(4, 0), at(6, 0), at(8, 0)]
    const north = [at(0, 0), at(2, 0), at(2, 3), at(6, 3), at(6, 0), at(8, 0)]
    const south = [at(0, 0), at(4, 0), at(4, -2), at(8, -2), at(8, 0)]
    const [a, b, c] = tagPoints([straight, north, south])
    expect(distanceToLineM(a, straight)).toBeLessThan(1)
    expect(distanceToLineM(b, north)).toBeLessThan(1)
    expect(distanceToLineM(c, south)).toBeLessThan(1)
    expect(Math.min(distanceToLineM(b, straight), distanceToLineM(b, south))).toBeGreaterThan(250)
    expect(Math.min(distanceToLineM(c, straight), distanceToLineM(c, north))).toBeGreaterThan(150)
    expect(Math.min(distanceToLineM(a, north), distanceToLineM(a, south))).toBeGreaterThan(90)
  })

  it('one way alone has its tag halfway along', () => {
    const [p] = tagPoints([[at(0, 0), at(4, 0)]])
    expect(haversineM(p[0], p[1], ...at(2, 0))).toBeLessThan(10) // within half a sampling step
  })
})
