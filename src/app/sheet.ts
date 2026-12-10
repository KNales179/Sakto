// The fare sheet's three sizes, dragged by its handle: everything, the fare with From and To, or just the fare.
export type Stage = 'full' | 'less' | 'small'

const KEY = 'sakto.sheet'
const OLD = 'sakto.fare-details' // before 2026-12-11 the card only folded its details
const ORDER: Stage[] = ['full', 'less', 'small']
/** How far a drag must go to change one size, and how fast (px per ms) a short flick must be. */
const STEP_PX = 60
const FLICK = 0.5

export function storedStage(storage: Storage | undefined = globalThis.localStorage): Stage {
  try {
    const v = storage?.getItem(KEY)
    if (v && (ORDER as string[]).includes(v)) return v as Stage
    return storage?.getItem(OLD) === 'hidden' ? 'less' : 'full'
  } catch {
    return 'full'
  }
}

export function storeStage(stage: Stage, storage: Storage | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(KEY, stage)
  } catch {
    // Storage blocked: the size just isn't remembered.
  }
}

export function stageStep(stage: Stage, dir: 'smaller' | 'bigger'): Stage {
  const i = ORDER.indexOf(stage) + (dir === 'smaller' ? 1 : -1)
  return ORDER[Math.min(ORDER.length - 1, Math.max(0, i))]
}

/** Where a drag of `dy` px (down is positive), ending at `velocity` px/ms, leaves the sheet. */
export function stageAfterDrag(stage: Stage, dy: number, velocity: number): Stage {
  let steps = Math.trunc(dy / (STEP_PX * 2.5)) + (Math.abs(dy) >= STEP_PX ? Math.sign(dy) : 0)
  if (steps === 0 && Math.abs(velocity) >= FLICK) steps = Math.sign(velocity)
  const i = ORDER.indexOf(stage) + steps
  return ORDER[Math.min(ORDER.length - 1, Math.max(0, i))]
}
