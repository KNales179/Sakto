// Runs routing off the main thread. Loads the town's roads and boundary once, then answers route requests.
import { pointInBoundary, type Ring } from '../geo/boundary.ts'
import { haversineM } from '../geo/distance.ts'
import { route } from './astar.ts'
import { decodeGraph, type Graph } from './graph-format.ts'
import { nameLookup, type RoadNames } from './names.ts'
import { routeOptions } from './options.ts'
import { buildSnapIndex, snap, snapPickup, type SnapIndex } from './snap.ts'

export type LonLat = [number, number]
export type RouterRequest =
  | { id: number; type: 'load'; base: string }
  | { id: number; type: 'route'; from: LonLat; to: LonLat }
  | { id: number; type: 'leg'; from: LonLat; to: LonLat }
/** One way to go: the usual route, or another a driver might take, named by the street that sets it apart. */
export interface WayToGo {
  distanceM: number
  coords: LonLat[]
  via: string | null
}
export type RouteOutcome =
  /** distanceM and coords are the usual route's, options[0]; the other options follow it. */
  | { kind: 'route'; distanceM: number; coords: LonLat[]; pickup: LonLat; dropoff: LonLat; options: WayToGo[] }
  | { kind: 'outside' }
  | { kind: 'no-road' }
  | { kind: 'no-route' }
  | { kind: 'leg'; distanceM: number; coords: LonLat[] }
export type RouterResponse = { id: number; ok: true; result: RouteOutcome | null } | { id: number; ok: false; error: string }

/** Trip mode: the road actually driven between two GPS fixes. Falls back to the straight line when the road route
 *  is implausibly long (a fix snapped to the wrong road) or there is no road nearby. */
function leg(g: Graph, idx: SnapIndex, from: LonLat, to: LonLat): RouteOutcome {
  const straight = haversineM(from[0], from[1], to[0], to[1])
  const line: RouteOutcome = { kind: 'leg', distanceM: straight, coords: [from, to] }
  const a = snap(g, idx, ...from, 60)
  const b = snap(g, idx, ...to, 60)
  if (!a || !b) return line
  const r = route(g, a, b, { byDistance: true })
  if (!r || r.distanceM > straight * 3 + 150) return line
  return { kind: 'leg', distanceM: r.distanceM, coords: r.coords }
}

let pack: { g: Graph; idx: SnapIndex; rings: Ring[]; name: (wayId: number) => string | null } | null = null

export async function handleRouterRequest(req: RouterRequest, fetchImpl: typeof fetch = fetch): Promise<RouterResponse> {
  try {
    if (req.type === 'load') {
      const get = async (name: string) => {
        const res = await fetchImpl(`${req.base}/${name}`)
        if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`)
        return res
      }
      const g = decodeGraph(await (await get('roads.bin')).arrayBuffer())
      const rings = (await (await get('boundary.json')).json()) as Ring[]
      // Road names came later: a pack that doesn't list them routes the same, with unnamed options.
      const manifest = (await get('manifest.json').then((r) => r.json()).catch(() => null)) as { files?: Record<string, unknown> } | null
      const names = manifest?.files?.['road-names.json'] ? ((await get('road-names.json').then((r) => r.json()).catch(() => null)) as RoadNames | null) : null
      pack = { g, idx: buildSnapIndex(g), rings, name: nameLookup(names) }
      return { id: req.id, ok: true, result: null }
    }

    if (!pack) return { id: req.id, ok: false, error: 'The town pack is not loaded yet.' }
    const { g, idx, rings, name } = pack
    if (req.type === 'leg') return { id: req.id, ok: true, result: leg(g, idx, req.from, req.to) }
    if (!pointInBoundary(rings, ...req.from) || !pointInBoundary(rings, ...req.to)) return { id: req.id, ok: true, result: { kind: 'outside' } }
    // The meter starts where a tricycle would pick the person up (the nearest main road, unless they're in a
    // village), not where they are standing. The drop-off is the nearest road to where they're going.
    const a = snapPickup(g, idx, ...req.from)
    const b = snap(g, idx, ...req.to)
    if (!a || !b) return { id: req.id, ok: true, result: { kind: 'no-road' } }
    const options = routeOptions(g, a, b, name).map(({ distanceM, coords, via }) => ({ distanceM, coords, via }))
    if (!options.length) return { id: req.id, ok: true, result: { kind: 'no-route' } }
    const [usual] = options
    return {
      id: req.id,
      ok: true,
      result: { kind: 'route', distanceM: usual.distanceM, coords: usual.coords, pickup: usual.coords[0], dropoff: usual.coords[usual.coords.length - 1], options },
    }
  } catch (err) {
    return { id: req.id, ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

declare const WorkerGlobalScope: unknown
if (typeof WorkerGlobalScope !== 'undefined') {
  self.onmessage = async (e: MessageEvent<RouterRequest>) => self.postMessage(await handleRouterRequest(e.data))
}
