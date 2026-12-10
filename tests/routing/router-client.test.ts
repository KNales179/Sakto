// The routing worker's logic, run in-process against the built Lucena pack (skipped until it exists).
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { handleRouterRequest } from '../../src/routing/router.worker.ts'

const DIR = join('public', 'packs', 'lucena')
const built = existsSync(join(DIR, 'manifest.json'))
const diskFetch = (async (url: string) => {
  const name = String(url).split('/').pop()!
  return new Response(readFileSync(join(DIR, name)))
}) as unknown as typeof fetch

describe.skipIf(!built)('router worker', () => {
  it('refuses to route before the pack is loaded', async () => {
    const res = await handleRouterRequest({ id: 1, type: 'route', from: [121.6172, 13.9318], to: [121.626, 13.9408] }, diskFetch)
    expect(res.ok).toBe(false)
  })

  it('loads the pack', async () => {
    const res = await handleRouterRequest({ id: 2, type: 'load', base: '/packs/lucena' }, diskFetch)
    expect(res).toEqual({ id: 2, ok: true, result: null })
  })

  it('routes between two points in the city', async () => {
    const res = await handleRouterRequest({ id: 3, type: 'route', from: [121.6172, 13.9318], to: [121.626, 13.9408] }, diskFetch)
    expect(res.ok).toBe(true)
    if (!res.ok || res.result?.kind !== 'route') throw new Error(`expected a route, got ${JSON.stringify(res)}`)
    expect(res.result.distanceM).toBeGreaterThan(0)
    expect(res.result.coords.length).toBeGreaterThan(1)
    expect(res.result.pickup).toEqual(res.result.coords[0])
    expect(res.result.dropoff).toEqual(res.result.coords.at(-1))
  })

  it('says "outside" for a point beyond the city (Tayabas)', async () => {
    const res = await handleRouterRequest({ id: 4, type: 'route', from: [121.6172, 13.9318], to: [121.59, 14.02] }, diskFetch)
    expect(res).toEqual({ id: 4, ok: true, result: { kind: 'outside' } })
  })

  it('says "no-road" for a point in town far from any road (the bay)', async () => {
    const res = await handleRouterRequest({ id: 5, type: 'route', from: [121.6172, 13.9318], to: [121.63, 13.85] }, diskFetch)
    expect(res).toEqual({ id: 5, ok: true, result: { kind: 'no-road' } })
  })
})

// Real trips the owner checked against how Lucena tricycle drivers go.
describe.skipIf(!built)('router worker: Lucena trips as drivers take them', () => {
  const near = (c: [number, number][], [lon, lat]: [number, number], m: number) =>
    c.some(([x, y]) => Math.hypot((x - lon) * 108_000, (y - lat) * 111_320) < m)
  const routeOf = async (from: [number, number], to: [number, number]) => {
    await handleRouterRequest({ id: 20, type: 'load', base: '/packs/lucena' }, diskFetch)
    const r = await handleRouterRequest({ id: 21, type: 'route', from, to }, diskFetch)
    if (!r.ok || r.result?.kind !== 'route') throw new Error(`no route: ${JSON.stringify(r)}`)
    return r.result
  }

  it('into Barangay 6 from Dalahican Road: straight down P. Gomez, one turn onto Enriquez, not through Santo Rosario', async () => {
    const r = await routeOf([121.6236, 13.9377], [121.6135, 13.9333])
    expect(near(r.coords, [121.61388, 13.93792], 10)).toBe(true) // the P. Gomez / Enriquez corner
    expect(near(r.coords, [121.61687, 13.93692], 10)).toBe(false) // the lane into Santo Rosario
  })

  it('from a lane off Dalahican Road, the pickup is on Dalahican Road, not at the door', async () => {
    const r = await routeOf([121.62330, 13.92782], [121.62076, 13.93411])
    // Dalahican Road runs about north–south through lon 121.6224–121.6229 here; the lane's door end is ~100 m east.
    expect(r.pickup[0]).toBeLessThan(121.6231)
  })
})

describe.skipIf(!built)('router worker: trip legs', () => {
  it('measures a 1 km stretch of road as about 1 km', async () => {
    await handleRouterRequest({ id: 10, type: 'load', base: '/packs/lucena' }, diskFetch)
    const r = await handleRouterRequest({ id: 11, type: 'route', from: [121.6172, 13.9318], to: [121.626, 13.9408] }, diskFetch)
    if (!r.ok || r.result?.kind !== 'route') throw new Error('no route')
    // The point ~1 km along the planned route.
    let acc = 0
    let k = 1
    const c = r.result.coords
    for (; k < c.length && acc < 1000; k++) acc += Math.hypot((c[k][0] - c[k - 1][0]) * 108_000, (c[k][1] - c[k - 1][1]) * 111_320)
    const leg = await handleRouterRequest({ id: 12, type: 'leg', from: c[0], to: c[k - 1] }, diskFetch)
    if (!leg.ok || leg.result?.kind !== 'leg') throw new Error(`no leg: ${JSON.stringify(leg)}`)
    expect(leg.result.distanceM).toBeGreaterThan(900)
    expect(leg.result.distanceM).toBeLessThan(1600)
  })
})

describe.skipIf(!built)('router worker: other ways to go', () => {
  const PEREZ_PARK: [number, number] = [121.612818, 13.92763]
  const SM_CITY: [number, number] = [121.625985, 13.940762]

  it('a cross-town trip comes with other ways a driver might take, each named by a street', async () => {
    await handleRouterRequest({ id: 30, type: 'load', base: '/packs/lucena' }, diskFetch)
    const r = await handleRouterRequest({ id: 31, type: 'route', from: PEREZ_PARK, to: SM_CITY }, diskFetch)
    if (!r.ok || r.result?.kind !== 'route') throw new Error(`no route: ${JSON.stringify(r)}`)
    const { options } = r.result
    expect(options.length).toBeGreaterThanOrEqual(2)
    expect(options[0].coords).toEqual(r.result.coords)
    expect(options[0].distanceM).toBe(r.result.distanceM)
    for (const o of options) expect(o.via).toMatch(/\w/)
  })

  it('a pack from before road names still routes, with unnamed ways, and never asks for the names', async () => {
    const asked: string[] = []
    const oldPack = (async (url: string) => {
      const name = String(url).split('/').pop()!
      asked.push(name)
      if (name === 'manifest.json') {
        const m = JSON.parse(readFileSync(join(DIR, name), 'utf8'))
        delete m.files['road-names.json']
        return new Response(JSON.stringify(m))
      }
      return new Response(readFileSync(join(DIR, name)))
    }) as unknown as typeof fetch
    await handleRouterRequest({ id: 32, type: 'load', base: '/packs/lucena' }, oldPack)
    const r = await handleRouterRequest({ id: 33, type: 'route', from: PEREZ_PARK, to: SM_CITY }, oldPack)
    if (!r.ok || r.result?.kind !== 'route') throw new Error(`no route: ${JSON.stringify(r)}`)
    expect(r.result.options.length).toBeGreaterThanOrEqual(2)
    for (const o of r.result.options) expect(o.via).toBeNull()
    expect(asked).not.toContain('road-names.json')
  })
})
