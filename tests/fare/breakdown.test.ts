import { describe, expect, it } from 'vitest'
import { fareBreakdown } from '../../src/fare/breakdown.ts'
import { fareFor } from '../../src/fare/calculate.ts'
import { LUCENA_2914 } from '../../src/fare/lucena-2914.ts'

describe('fare breakdown on the card', () => {
  it('4.6 km regular: first 2 km ₱20 + 3 km × ₱5 = ₱35', () => {
    const b = fareBreakdown(LUCENA_2914, 4600, 'regular', false)
    expect(b).toMatchObject({ base: 20, extraKm: 3, step: 5, subtotal: 35, total: 35, chargedKm: 5 })
  })
  it('the discount is shown as the 80% of the subtotal', () => {
    expect(fareBreakdown(LUCENA_2914, 4600, 'regular', true)).toMatchObject({ subtotal: 35, total: 28 })
  })
  it('always adds up to the fare the engine charges, 0–25 km, every option', () => {
    for (let m = 0; m <= 25_000; m += 137)
      for (const trip of ['regular', 'special'] as const)
        for (const d of [false, true]) expect(fareBreakdown(LUCENA_2914, m, trip, d).total, `${m} ${trip} ${d}`).toBe(fareFor(LUCENA_2914, m / 1000, { trip, discounted: d }).amount)
  })
})
