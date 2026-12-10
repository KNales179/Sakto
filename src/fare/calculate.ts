import type { FareResult, FareTable, TripKind } from './types.ts'

/** Whole metres in, charged km out: nearest km with .5 going up, never under 2 km. */
export function roundKm(distanceM: number): number {
  const m = Math.round(distanceM)
  return Math.max(2, Math.floor(m / 1000 + 0.5))
}

/** Money to the centavo, so 0.8 × an odd amount never shows float noise. */
const money = (x: number) => Math.round(x * 100) / 100

export function fareFor(
  table: FareTable,
  distanceKm: number,
  opts: { trip: TripKind; discounted: boolean },
): FareResult {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) {
    throw new Error(`Distance must be a finite, non-negative number of km (got ${distanceKm})`)
  }
  const distanceM = Math.round(distanceKm * 1000)
  const chargedKm = roundKm(distanceM)
  const last = table.rows[table.rows.length - 1]
  const row = table.rows.find((r) => r.km === chargedKm)

  let amount: number
  if (row) {
    if (opts.trip === 'regular') amount = opts.discounted ? row.regularDiscounted : row.regular
    else amount = opts.discounted ? row.specialDiscounted : row.special
  } else {
    const extra = chargedKm - last.km
    const full = opts.trip === 'regular' ? last.regular + extra * table.stepRegular : last.special + extra * table.stepSpecial
    amount = opts.discounted ? money(full * table.discountRate) : full
  }

  return { distanceM, chargedKm, trip: opts.trip, discounted: opts.discounted, amount, beyondTable: !row }
}
