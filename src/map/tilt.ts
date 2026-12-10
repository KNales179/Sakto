// The map is flat and north-up by default; a button on the map tilts it into the 3D view. The choice is remembered
// on the phone, so the map opens the way the rider left it.
const KEY = 'sakto.tilt'

export type View = { pitch: number; bearing: number }

const TILTED: View = { pitch: 55, bearing: -17 }
const FLAT: View = { pitch: 0, bearing: 0 }

export const viewFor = (tilted: boolean): View => ({ ...(tilted ? TILTED : FLAT) })

export function storedTilt(storage: Storage | undefined = globalThis.localStorage): boolean {
  try {
    return storage?.getItem(KEY) === 'on'
  } catch {
    return false
  }
}

export function storeTilt(on: boolean, storage: Storage | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(KEY, on ? 'on' : 'off')
  } catch {
    /* private mode: the choice lasts until the page closes */
  }
}
