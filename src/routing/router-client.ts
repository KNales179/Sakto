// The page's handle on the routing worker: load the pack once, then ask for routes.
import type { LonLat, RouteOutcome, RouterRequest, RouterResponse, WayToGo } from './router.worker.ts'

export type { LonLat, RouteOutcome, WayToGo }

type Unsent = RouterRequest extends infer R ? (R extends RouterRequest ? Omit<R, 'id'> : never) : never

export interface Router {
  route(from: LonLat, to: LonLat): Promise<RouteOutcome>
  /** Trip mode: the road driven between two fixes. */
  leg(from: LonLat, to: LonLat): Promise<{ distanceM: number; coords: LonLat[] } | null>
  close(): void
}

export function createRouter(base: string): Router {
  const worker = new Worker(new URL('./router.worker.ts', import.meta.url), { type: 'module' })
  const waiting = new Map<number, { resolve: (r: RouteOutcome | null) => void; reject: (e: Error) => void }>()
  let next = 1
  worker.onmessage = (e: MessageEvent<RouterResponse>) => {
    const w = waiting.get(e.data.id)
    if (!w) return
    waiting.delete(e.data.id)
    if (e.data.ok) w.resolve(e.data.result)
    else w.reject(new Error(e.data.error))
  }
  const ask = (req: Unsent) =>
    new Promise<RouteOutcome | null>((resolve, reject) => {
      const id = next++
      waiting.set(id, { resolve, reject })
      worker.postMessage({ ...req, id })
    })
  const loaded = ask({ type: 'load', base })
  return {
    async route(from, to) {
      await loaded
      return (await ask({ type: 'route', from, to }))!
    },
    async leg(from, to) {
      await loaded
      const r = await ask({ type: 'leg', from, to })
      return r?.kind === 'leg' ? { distanceM: r.distanceM, coords: r.coords } : null
    },
    close() {
      worker.terminate()
      for (const w of waiting.values()) w.reject(new Error('Router closed'))
      waiting.clear()
    },
  }
}
