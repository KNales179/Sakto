import { describe, expect, test } from 'vitest'
import { fareFor, roundKm } from '../../src/fare/calculate.ts'
import { LUCENA_2914 } from '../../src/fare/lucena-2914.ts'

const reg = (km: number, discounted = false) => fareFor(LUCENA_2914, km, { trip: 'regular', discounted })
const spe = (km: number, discounted = false) => fareFor(LUCENA_2914, km, { trip: 'special', discounted })

describe('the printed matrix (Ord. 2914 s.2025)', () => {
  test('has every row from 2 to 20 km', () => {
    expect(LUCENA_2914.rows.map((r) => r.km)).toEqual(Array.from({ length: 19 }, (_, i) => i + 2))
  })

  test('fareFor returns the printed value for every row and column', () => {
    for (const row of LUCENA_2914.rows) {
      expect(reg(row.km).amount).toBe(row.regular)
      expect(reg(row.km, true).amount).toBe(row.regularDiscounted)
      expect(spe(row.km).amount).toBe(row.special)
      expect(spe(row.km, true).amount).toBe(row.specialDiscounted)
    }
  })

  test('the formula reproduces every printed row', () => {
    for (const row of LUCENA_2914.rows) {
      expect(row.regular).toBe(20 + (row.km - 2) * 5)
      expect(row.special).toBe(60 + (row.km - 2) * 10)
      expect(row.regularDiscounted).toBeCloseTo(row.regular * 0.8, 10)
      expect(row.specialDiscounted).toBeCloseTo(row.special * 0.8, 10)
    }
  })
})

describe('rounding to the nearest km, .5 up', () => {
  test.each([
    [0, 20],
    [2.0, 20],
    [2.3, 20],
    [2.4, 20],
    [2.4999999, 25],
    [2.5, 25],
    [19.5, 110],
    [20.0, 110],
  ])('%s km regular is ₱%s', (km, amount) => {
    expect(reg(km).amount).toBe(amount)
  })

  test('roundKm works in whole metres with a 2 km floor', () => {
    expect(roundKm(0)).toBe(2)
    expect(roundKm(2499)).toBe(2)
    expect(roundKm(2500)).toBe(3)
    expect(roundKm(2499.6)).toBe(3)
  })

  test('the result reports the distance in whole metres and the charged km', () => {
    const r = reg(2.4999999)
    expect(r.distanceM).toBe(2500)
    expect(r.chargedKm).toBe(3)
  })
})

describe('beyond the printed table', () => {
  test('21 km continues the step and says so', () => {
    expect(reg(21)).toMatchObject({ amount: 115, beyondTable: true, chargedKm: 21 })
    expect(spe(21)).toMatchObject({ amount: 250, beyondTable: true })
    expect(reg(21, true).amount).toBe(92)
  })

  test('20 km is still inside the table', () => {
    expect(reg(20).beyondTable).toBe(false)
  })
})

describe('discounts', () => {
  test('special at 2 km is ₱48 and regular at 20 km is ₱88', () => {
    expect(spe(2, true).amount).toBe(48)
    expect(reg(20, true).amount).toBe(88)
  })
})

describe('bad input', () => {
  test('throws on NaN and negative distances', () => {
    expect(() => reg(Number.NaN)).toThrow()
    expect(() => reg(-1)).toThrow()
  })
})
