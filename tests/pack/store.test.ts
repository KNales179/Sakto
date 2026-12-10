import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { checkUpdate, deletePack, downloadPack, installedPack, PACK_CACHE, STAGING, type PackManifest } from '../../src/pack/store.ts'
import { FakeCaches } from './fake-caches.ts'

const BASE = 'https://sakto.test/packs/lucena'
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex')

function server(files: Record<string, Uint8Array<ArrayBuffer>>, version = 1, corrupt?: string) {
  const manifest: PackManifest = {
    town: 'lucena', version, builtAt: '2026-12-09T00:00:00Z', osmDate: 'x', notes: [],
    files: Object.fromEntries(Object.entries(files).map(([n, b]) => [n, { bytes: b.length, sha256: sha(b) }])),
  }
  const fetchImpl = (async (url: string) => {
    const name = new URL(url).pathname.split('/').pop()!
    if (name === 'manifest.json') return new Response(JSON.stringify(manifest))
    const body = name === corrupt ? new Uint8Array(files[name].length) : files[name]
    return new Response(body)
  }) as unknown as typeof fetch
  return { manifest, fetchImpl }
}

const FILES = { 'roads.bin': new Uint8Array([1, 2, 3, 4]), 'map.pmtiles': new Uint8Array(5000).fill(7) }

describe('pack store', () => {
  it('downloads, verifies and installs the pack, manifest last', async () => {
    const cs = new FakeCaches()
    const { fetchImpl } = server(FILES)
    const seen: number[] = []
    await downloadPack(BASE, { caches: cs as never, fetchImpl, onProgress: (p) => seen.push(p) })
    const cache = await cs.open(PACK_CACHE)
    expect([...cache.map.keys()].at(-1)).toBe(`${BASE}/manifest.json`)
    expect(new Uint8Array(await (await cache.match(`${BASE}/roads.bin`))!.arrayBuffer())).toEqual(FILES['roads.bin'])
    expect(seen.at(-1)).toBe(1)
    expect(await cs.has(STAGING)).toBe(false)
    expect((await installedPack(BASE, cs as never))?.version).toBe(1)
  })

  // The first-open screen ticks off each part of the download as it lands.
  it('reports each file once it has passed its check, in download order', async () => {
    const { fetchImpl } = server(FILES)
    const files: string[] = []
    await downloadPack(BASE, { caches: new FakeCaches() as never, fetchImpl, onFile: (name) => files.push(name) })
    expect(files).toEqual(['roads.bin', 'map.pmtiles'])
  })

  it('never reports a file that failed its check', async () => {
    const { fetchImpl } = server(FILES, 1, 'map.pmtiles')
    const files: string[] = []
    await expect(downloadPack(BASE, { caches: new FakeCaches() as never, fetchImpl, onFile: (name) => files.push(name) })).rejects.toThrow()
    expect(files).toEqual(['roads.bin'])
  })

  it('a corrupt file throws and leaves the installed pack alone', async () => {
    const cs = new FakeCaches()
    await downloadPack(BASE, { caches: cs as never, fetchImpl: server(FILES).fetchImpl })
    await expect(downloadPack(BASE, { caches: cs as never, fetchImpl: server(FILES, 2, 'map.pmtiles').fetchImpl })).rejects.toThrow(/map\.pmtiles/)
    expect((await installedPack(BASE, cs as never))?.version).toBe(1)
    expect(await cs.has(STAGING)).toBe(false)
  })

  it('sees an update only when the pack changed', async () => {
    const cs = new FakeCaches()
    await downloadPack(BASE, { caches: cs as never, fetchImpl: server(FILES).fetchImpl })
    expect(await checkUpdate(BASE, { caches: cs as never, fetchImpl: server(FILES).fetchImpl })).toBeNull()
    expect((await checkUpdate(BASE, { caches: cs as never, fetchImpl: server(FILES, 2).fetchImpl }))?.version).toBe(2)
  })

  it('delete removes the pack', async () => {
    const cs = new FakeCaches()
    await downloadPack(BASE, { caches: cs as never, fetchImpl: server(FILES).fetchImpl })
    await deletePack(cs as never)
    expect(await installedPack(BASE, cs as never)).toBeNull()
  })
})
