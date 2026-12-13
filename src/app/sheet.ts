// The fare sheet's three sizes, dragged by its handle: everything, the fare with From and To, or just the fare.
export type Stage = 'full' | 'less' | 'small'

const KEY = 'sakto.sheet'
const OLD = 'sakto.fare-details' // before 2026-12-11 the card only folded its details
const ORDER: Stage[] = ['full', 'less', 'small']
/** How fast (px per ms) a short flick must be to carry on to the next size. */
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

/** How many px of From/To (`fieldsH`) and details (`detailsH`) a size shows, counted from the smallest. */
export function revealOf(stage: Stage, fieldsH: number, detailsH: number): number {
  return stage === 'small' ? 0 : stage === 'less' ? fieldsH : fieldsH + detailsH
}

/** Mid-drag, how open each fold is when the sheet shows `reveal` px: From and To open first, then the details. */
export function foldsAt(reveal: number, fieldsH: number, detailsH: number): { fields: number; details: number } {
  const r = Math.min(fieldsH + detailsH, Math.max(0, reveal))
  const fields = Math.min(r, fieldsH)
  return { fields, details: r - fields }
}

/**
 * Where the sheet settles when the finger lets go at `reveal` px, moving at `velocity` px/ms (down is positive).
 * `room`: the most the sheet can show before it hits its height limit and scrolls; a size past it sits there.
 */
export function stageAtReveal(reveal: number, fieldsH: number, detailsH: number, velocity: number, room = Infinity): Stage {
  reveal = Math.min(reveal, room)
  const sizes = (['small', 'less', 'full'] as const).map((stage) => ({ stage, at: Math.min(room, revealOf(stage, fieldsH, detailsH)) }))
  if (velocity <= -FLICK) return (sizes.find((x) => x.at > reveal) ?? sizes[2]).stage
  if (velocity >= FLICK) return ([...sizes].reverse().find((x) => x.at < reveal) ?? sizes[0]).stage
  return sizes.reduce((best, x) => (Math.abs(x.at - reveal) < Math.abs(best.at - reveal) ? x : best)).stage
}
