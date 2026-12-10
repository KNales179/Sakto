// The guided tour (as in FiCo): the screen dims except a spotlight on one part of the map screen, with a card that
// says what it's for. Offered once after the first setup; replayed any time from Settings → How Sakto works.
import type { Key } from '../i18n/en.ts'

export interface TourStep {
  /** The element marked data-tour="…" to light up; null for a card in the middle of a dimmed screen. */
  target: string | null
  title: Key
  body: Key
}

export const TOUR: TourStep[] = [
  { target: null, title: 'tour1Title', body: 'tour1Body' },
  { target: 'location', title: 'tour2Title', body: 'tour2Body' },
  { target: 'fields', title: 'tour3Title', body: 'tour3Body' },
  { target: 'meter', title: 'tour4Title', body: 'tour4Body' },
  { target: 'tilt', title: 'tour5Title', body: 'tour5Body' },
  { target: 'settings', title: 'tour6Title', body: 'tour6Body' },
  { target: null, title: 'tour7Title', body: 'tour7Body' },
]

export type Box = { left: number; top: number; width: number; height: number }
export type Placed = { left: number; top: number; side: 'above' | 'below' | 'center' }

const MARGIN = 12 // from the screen's edges
const GAP = 16 // between the lit-up part and the card

const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), Math.max(lo, hi))

/** Where the card goes: below the target if it fits, else above, else wherever there's more room, always on screen. */
export function placeBubble(target: Box | null, bubble: { w: number; h: number }, view: { w: number; h: number }): Placed {
  if (!target) return { left: Math.round((view.w - bubble.w) / 2), top: Math.round((view.h - bubble.h) / 2), side: 'center' }
  const left = clamp(Math.round(target.left + target.width / 2 - bubble.w / 2), MARGIN, view.w - bubble.w - MARGIN)
  const below = target.top + target.height + GAP
  const above = target.top - GAP - bubble.h
  const fitsBelow = below + bubble.h <= view.h - MARGIN
  const fitsAbove = above >= MARGIN
  const side = fitsBelow ? 'below' : fitsAbove ? 'above' : view.h - below > target.top ? 'below' : 'above'
  const top = clamp(side === 'below' ? below : above, MARGIN, view.h - bubble.h - MARGIN)
  return { left, top, side }
}

const SEEN = 'sakto.tour'

export function tourSeen(storage: Storage | undefined = globalThis.localStorage): boolean {
  try {
    return storage?.getItem(SEEN) === 'seen'
  } catch {
    return true // can't remember it: don't offer it on every open
  }
}

export function markTourSeen(storage: Storage | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(SEEN, 'seen')
  } catch {
    /* private mode */
  }
}
