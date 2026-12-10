// The Lucena pack's state on this device, and the actions on it (download, update, delete).
import { useCallback, useEffect, useState } from 'react'
import { isRunningInstalled } from '../lib/installed.ts'
import { askToKeep } from '../pack/keep.ts'
import { checkUpdate, deletePack, downloadPack, fetchManifest, installedPack, packBytes, type PackManifest } from '../pack/store.ts'

export const PACK_BASE = () => `${location.origin}/packs/lucena`

export type PackStatus = 'checking' | 'missing' | 'ready'

export function usePack() {
  const [status, setStatus] = useState<PackStatus>('checking')
  const [manifest, setManifest] = useState<PackManifest | null>(null)
  const [generation, setGeneration] = useState(0) // bumps when a new pack is swapped in, so the map and router reload

  useEffect(() => {
    let live = true
    installedPack(PACK_BASE())
      .catch(() => null)
      .then((m) => {
        if (!live) return
        setManifest(m)
        setStatus(m ? 'ready' : 'missing')
        // Installed on the home screen, the browser keeps Sakto's storage when asked (a tab may not have been).
        if (m && isRunningInstalled()) void askToKeep()
      })
    return () => {
      live = false
    }
  }, [])

  const download = useCallback(async (onProgress: (p: number) => void, onFile?: (name: string) => void) => {
    const m = await downloadPack(PACK_BASE(), { onProgress, onFile })
    void askToKeep()
    setManifest(m)
    setStatus('ready')
    return m
  }, [])

  /** Returns 'latest', or 'updated' after downloading and swapping in a newer pack. */
  const update = useCallback(async (onProgress: (p: number) => void): Promise<'latest' | 'updated'> => {
    const newer = await checkUpdate(PACK_BASE())
    if (!newer) return 'latest'
    const m = await downloadPack(PACK_BASE(), { manifest: newer, onProgress })
    void askToKeep()
    setManifest(m)
    setGeneration((g) => g + 1)
    return 'updated'
  }, [])

  const remove = useCallback(async () => {
    await deletePack()
    setManifest(null)
    setStatus('missing')
  }, [])

  return { status, manifest, generation, download, update, remove }
}

export async function remotePackSize(): Promise<number | null> {
  try {
    return packBytes(await fetchManifest(PACK_BASE()))
  } catch {
    return null
  }
}
