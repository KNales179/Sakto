import { describe, expect, it } from 'vitest'
import { placeDetail, placeLabel, searchFrom } from '../../src/search/result.ts'

describe('a search result, read at a glance', () => {
  it('says what the place is, then where it is', () => {
    expect(placeDetail({ name: 'Jollibee', kind: 'fast_food', near: 'SM City Lucena' }, 'en')).toBe('Fast food · SM City Lucena')
  })

  it('says it in Filipino too', () => {
    expect(placeDetail({ name: 'Mercury Drug', kind: 'pharmacy', near: 'Quezon Avenue' }, 'fil')).toBe('Botika · Quezon Avenue')
  })

  it('says only what it is when nothing says where', () => {
    expect(placeDetail({ name: 'Barangay Ibabang Dupay', kind: 'barangay' }, 'en')).toBe('Barangay')
  })

  it('does not repeat a street the name already gives', () => {
    expect(placeDetail({ name: 'Quezon Avenue Market', kind: 'marketplace', near: 'quezon avenue' }, 'en')).toBe('Market')
  })

  it('names a kind it has no word for from its tag', () => {
    expect(placeDetail({ name: 'Shine Car Wash', kind: 'car_wash' }, 'en')).toBe('Car wash')
  })
})

describe('a picked place in its field', () => {
  it('keeps the branch, so the rider sees which one they picked', () => {
    expect(placeLabel({ name: 'Jollibee', near: 'SM City Lucena' })).toBe('Jollibee, SM City Lucena')
  })

  it('is just the name when there is no branch or street', () => {
    expect(placeLabel({ name: 'Perez Park' })).toBe('Perez Park')
  })

  it('is just the name when the name already says where', () => {
    expect(placeLabel({ name: 'Jollibee SM City Lucena', near: 'SM City Lucena' })).toBe('Jollibee SM City Lucena')
  })
})

describe('where search measures from', () => {
  const start: [number, number] = [121.61, 13.93]
  const gps: [number, number] = [121.62, 13.94]

  it('measures the destination from the start of the ride', () => {
    expect(searchFrom('end', start, gps)).toBe(start)
  })

  it('measures the destination from the rider when there is no start yet', () => {
    expect(searchFrom('end', null, gps)).toBe(gps)
  })

  it('measures the start from the rider, not from the start being replaced', () => {
    expect(searchFrom('start', start, gps)).toBe(gps)
  })

  it('has nothing to measure from without a position', () => {
    expect(searchFrom('start', start, null)).toBeNull()
    expect(searchFrom('end', null, null)).toBeNull()
  })
})
