// "Use my location": off by default and remembered on the device. Positions are used on the phone only.
import { useEffect, useRef, useState } from 'react'

const STORE = 'sakto.loc'
/** After this long without a first fix, say that GPS is still looking and why it can be slow. */
export const SLOW_FIX_MS = 20_000
export type LonLat = [number, number]
export type LocState =
  | { kind: 'off' }
  | { kind: 'waiting'; slow?: boolean }
  | { kind: 'on'; at: LonLat; accuracy: number }
  | { kind: 'denied' }
  | { kind: 'unavailable' }
export type LocEvent = { type: 'fix'; at: LonLat; accuracy: number } | { type: 'error'; code: number } | { type: 'slow' }

// The Geolocation API's error codes (GeolocationPositionError).
const DENIED = 1
const UNAVAILABLE = 2

/**
 * GPS never gives up on its own: a phone with no data can take a minute or more for its first fix, and a moment
 * without signal keeps the last position. Only a refusal, or no way to locate at all before the first fix, says so.
 */
export function nextLocState(s: LocState, e: LocEvent): LocState {
  if (s.kind === 'off') return s
  if (e.type === 'fix') return { kind: 'on', at: e.at, accuracy: e.accuracy }
  if (e.type === 'slow') return s.kind === 'waiting' ? { kind: 'waiting', slow: true } : s
  if (e.code === DENIED) return { kind: 'denied' }
  if (s.kind === 'on') return s
  return e.code === UNAVAILABLE ? { kind: 'unavailable' } : s
}

export type TripGps = 'waiting' | 'ok' | 'weak' | 'unavailable' | 'denied'

/** Trip mode's GPS line after an error: before the first fix it keeps waiting; mid-ride it's a weak signal. */
export function gpsAfterError(current: TripGps, code: number): TripGps {
  if (code === DENIED) return 'denied'
  if (current === 'waiting' || current === 'unavailable') return code === UNAVAILABLE ? 'unavailable' : current
  return 'weak'
}

const stored = () => {
  try {
    return localStorage.getItem(STORE) === 'on'
  } catch {
    return false
  }
}

export function useLocation() {
  const [enabled, setEnabledState] = useState(stored)
  const [state, setState] = useState<LocState>({ kind: 'off' })
  const warm = useRef<GeolocationPosition | null>(null)

  // If permission was already given, get a position quietly so switching on is instant. Never prompts.
  useEffect(() => {
    navigator.permissions
      ?.query({ name: 'geolocation' })
      .then((p) => {
        if (p.state === 'granted') navigator.geolocation.getCurrentPosition((pos) => (warm.current = pos), () => {}, { maximumAge: 60_000, timeout: 15_000 })
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!enabled) {
      setState({ kind: 'off' })
      return
    }
    if (!('geolocation' in navigator)) {
      setState({ kind: 'unavailable' })
      return
    }
    const w = warm.current
    setState(w ? { kind: 'on', at: [w.coords.longitude, w.coords.latitude], accuracy: w.coords.accuracy } : { kind: 'waiting' })
    const step = (e: LocEvent) => setState((s) => nextLocState(s, e))
    const slow = setTimeout(() => step({ type: 'slow' }), SLOW_FIX_MS)
    // No timeout: the watch keeps looking for as long as it takes.
    const id = navigator.geolocation.watchPosition(
      (pos) => step({ type: 'fix', at: [pos.coords.longitude, pos.coords.latitude], accuracy: pos.coords.accuracy }),
      (err) => step({ type: 'error', code: err.code }),
      { enableHighAccuracy: true, maximumAge: 10_000 },
    )
    return () => {
      clearTimeout(slow)
      navigator.geolocation.clearWatch(id)
    }
  }, [enabled])

  const setEnabled = (on: boolean) => {
    try {
      localStorage.setItem(STORE, on ? 'on' : 'off')
    } catch {
      /* ignore */
    }
    setEnabledState(on)
  }
  return { enabled, setEnabled, state }
}

/** Keeps the screen on during a trip; re-acquired when the page becomes visible again. Returns false if unsupported. */
export function useWakeLock(active: boolean): boolean {
  const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator
  useEffect(() => {
    if (!active || !supported) return
    let lock: WakeLockSentinel | null = null
    const get = () => navigator.wakeLock.request('screen').then((l) => (lock = l)).catch(() => {})
    const onVis = () => document.visibilityState === 'visible' && get()
    void get()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      void lock?.release()
    }
  }, [active, supported])
  return supported
}
