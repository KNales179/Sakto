// The town pack on the device: downloaded once into Cache Storage, checked against the manifest's hashes,
// and swapped in only when complete. The service worker serves /packs/lucena/* from PACK_CACHE.
export const PACK_CACHE = 'sakto-pack-lucena'
export const STAGING = 'sakto-pack-lucena-staging'
/** Requests carrying this query skip the service worker's pack cache and go to the network. */
export const FRESH = 'fresh'

export interface PackManifest {
  town: string
  version: number
  builtAt: string
  osmDate: string
  files: Record<string, { bytes: number; sha256: string }>
  notes: string[]
}

interface Deps {
  caches?: CacheStorage
  fetchImpl?: typeof fetch
  onProgress?: (fraction: number) => void
  /** Called with a file's name once it has downloaded and passed its check. */
  onFile?: (name: string) => void
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
const fresh = (url: string, tag: string) => `${url}?${FRESH}=${tag}`

export async function installedPack(base: string, cs: CacheStorage = caches): Promise<PackManifest | null> {
  if (!(await cs.has(PACK_CACHE))) return null
  const res = await (await cs.open(PACK_CACHE)).match(`${base}/manifest.json`)
  return res ? ((await res.json()) as PackManifest) : null
}

export async function fetchManifest(base: string, fetchImpl: typeof fetch = fetch): Promise<PackManifest> {
  const res = await fetchImpl(fresh(`${base}/manifest.json`, String(Date.now())), { cache: 'no-store' })
  if (!res.ok) throw new Error(`manifest.json: HTTP ${res.status}`)
  return (await res.json()) as PackManifest
}

export const packBytes = (m: PackManifest) => Object.values(m.files).reduce((s, f) => s + f.bytes, 0)

/** Downloads every file into a staging cache, verifies it, then copies the pack in (manifest last). */
export async function downloadPack(base: string, deps: Deps & { manifest?: PackManifest } = {}): Promise<PackManifest> {
  const cs = deps.caches ?? caches
  const fetchImpl = deps.fetchImpl ?? fetch
  const manifest = deps.manifest ?? (await fetchManifest(base, fetchImpl))
  const total = packBytes(manifest) || 1
  let done = 0
  deps.onProgress?.(0)

  await cs.delete(STAGING)
  const staging = await cs.open(STAGING)
  try {
    for (const [name, info] of Object.entries(manifest.files)) {
      const res = await fetchImpl(fresh(`${base}/${name}`, info.sha256.slice(0, 12)), { cache: 'no-store' })
      if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`)
      const chunks: Uint8Array[] = []
      if (res.body) {
        const reader = res.body.getReader()
        for (;;) {
          const { done: end, value } = await reader.read()
          if (end) break
          chunks.push(value)
          done += value.length
          deps.onProgress?.(Math.min(0.99, done / total))
        }
      } else {
        const b = new Uint8Array(await res.arrayBuffer())
        chunks.push(b)
        done += b.length
      }
      const bytes = new Uint8Array(chunks.reduce((s, c) => s + c.length, 0))
      let at = 0
      for (const c of chunks) {
        bytes.set(c, at)
        at += c.length
      }
      if (bytes.length !== info.bytes || hex(await crypto.subtle.digest('SHA-256', bytes)) !== info.sha256) {
        throw new Error(`${name} failed its check`)
      }
      const type = name.endsWith('.json') ? 'application/json' : 'application/octet-stream'
      await staging.put(`${base}/${name}`, new Response(bytes, { headers: { 'Content-Type': type, 'Content-Length': String(bytes.length) } }))
      deps.onFile?.(name)
    }

    const live = await cs.open(PACK_CACHE)
    for (const name of Object.keys(manifest.files)) {
      const res = await staging.match(`${base}/${name}`)
      await live.put(`${base}/${name}`, res!)
    }
    await live.put(`${base}/manifest.json`, new Response(JSON.stringify(manifest), { headers: { 'Content-Type': 'application/json' } }))
    deps.onProgress?.(1)
    return manifest
  } finally {
    await cs.delete(STAGING)
  }
}

/** The server's manifest if it differs from the installed pack, else null. */
export async function checkUpdate(base: string, deps: Deps = {}): Promise<PackManifest | null> {
  const remote = await fetchManifest(base, deps.fetchImpl ?? fetch)
  const local = await installedPack(base, deps.caches ?? caches)
  if (!local) return remote
  const same =
    remote.version === local.version &&
    Object.keys(remote.files).length === Object.keys(local.files).length &&
    Object.entries(remote.files).every(([n, f]) => local.files[n]?.sha256 === f.sha256)
  return same ? null : remote
}

export async function deletePack(cs: CacheStorage = caches): Promise<void> {
  await cs.delete(PACK_CACHE)
  await cs.delete(STAGING)
}
