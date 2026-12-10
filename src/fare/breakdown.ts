// The fare card's breakdown: first 2 km, the km after it at the per-km rate, and the 20% discount.
import { fareFor } from './calculate.ts'
import type { FareTable, TripKind } from './types.ts'

export interface Breakdown {
  chargedKm: number
  base: number
  extraKm: number
  step: number
  subtotal: number
  discounted: boolean
  total: number
  beyondTable: boolean
}

export function fareBreakdown(table: FareTable, distanceM: number, trip: TripKind, discounted: boolean): Breakdown {
  const full = fareFor(table, distanceM / 1000, { trip, discounted: false })
  const charged = fareFor(table, distanceM / 1000, { trip, discounted })
  const first = table.rows[0]
  const base = trip === 'regular' ? first.regular : first.special
  const step = trip === 'regular' ? table.stepRegular : table.stepSpecial
  return {
    chargedKm: full.chargedKm,
    base,
    extraKm: full.chargedKm - table.firstKm,
    step,
    subtotal: full.amount,
    discounted,
    total: charged.amount,
    beyondTable: full.beyondTable,
  }
}
