// The browser's own install prompt (Chrome/Edge on Android and desktop), captured early so it's never missed.
// Safari never fires it: iPhone installs go through Share → Add to Home Screen, shown as steps instead. (FiCo's pattern.)
import { isRunningInstalled } from './installed.ts'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferred: BeforeInstallPromptEvent | null = null
const listeners = new Set<() => void>()

if (typeof window !== 'undefined') {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as BeforeInstallPromptEvent
    listeners.forEach((l) => l())
  })
  addEventListener('appinstalled', () => {
    deferred = null
    listeners.forEach((l) => l())
  })
}

export type InstallMode = 'prompt' | 'ios' | 'none'

export function installMode(): InstallMode {
  if (isRunningInstalled()) return 'none'
  if (deferred) return 'prompt'
  const ua = navigator.userAgent
  return /iPad|iPhone|iPod/.test(ua) ? 'ios' : 'none'
}

export const onInstallChange = (cb: () => void) => {
  listeners.add(cb)
  return () => void listeners.delete(cb)
}

export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false
  await deferred.prompt()
  const { outcome } = await deferred.userChoice
  deferred = null
  return outcome === 'accepted'
}
