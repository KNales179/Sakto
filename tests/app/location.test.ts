// "Use my location" and trip mode keep looking for GPS instead of giving up: a phone with no data can take a
// minute or more for its first fix, and a moment without signal mid-ride shouldn't throw the position away.
import { describe, expect, it } from 'vitest'
import { gpsAfterError, nextLocState, type LocState } from '../../src/app/location.ts'

// The Geolocation API's error codes.
const DENIED = 1
const UNAVAILABLE = 2
const TIMEOUT = 3

const waiting: LocState = { kind: 'waiting' }
const on: LocState = { kind: 'on', at: [121.61, 13.93], accuracy: 12 }

describe('Use my location', () => {
  it('turns on with the first fix, and follows later ones', () => {
    const first = nextLocState(waiting, { type: 'fix', at: [121.61, 13.93], accuracy: 12 })
    expect(first).toEqual(on)
    expect(nextLocState(first, { type: 'fix', at: [121.62, 13.94], accuracy: 8 })).toEqual({ kind: 'on', at: [121.62, 13.94], accuracy: 8 })
  })

  it('keeps the last position when GPS drops out for a moment', () => {
    expect(nextLocState(on, { type: 'error', code: TIMEOUT })).toBe(on)
    expect(nextLocState(on, { type: 'error', code: UNAVAILABLE })).toBe(on)
  })

  it('keeps looking when the first fix is slow, and says it is still looking', () => {
    expect(nextLocState(waiting, { type: 'error', code: TIMEOUT })).toEqual({ kind: 'waiting' })
    expect(nextLocState(waiting, { type: 'slow' })).toEqual({ kind: 'waiting', slow: true })
  })

  it('the slow hint never replaces a position or an error', () => {
    expect(nextLocState(on, { type: 'slow' })).toBe(on)
    expect(nextLocState({ kind: 'unavailable' }, { type: 'slow' })).toEqual({ kind: 'unavailable' })
  })

  it('says so when the phone cannot find itself at all, and recovers with a later fix', () => {
    const none = nextLocState({ kind: 'waiting', slow: true }, { type: 'error', code: UNAVAILABLE })
    expect(none).toEqual({ kind: 'unavailable' })
    expect(nextLocState(none, { type: 'fix', at: [121.61, 13.93], accuracy: 12 })).toEqual(on)
  })

  it('shows denied whenever permission is refused', () => {
    expect(nextLocState(waiting, { type: 'error', code: DENIED })).toEqual({ kind: 'denied' })
    expect(nextLocState(on, { type: 'error', code: DENIED })).toEqual({ kind: 'denied' })
  })

  it('ignores stray events once switched off', () => {
    const off: LocState = { kind: 'off' }
    expect(nextLocState(off, { type: 'fix', at: [121.61, 13.93], accuracy: 12 })).toBe(off)
    expect(nextLocState(off, { type: 'error', code: DENIED })).toBe(off)
    expect(nextLocState(off, { type: 'slow' })).toBe(off)
  })
})

describe("trip mode's GPS line", () => {
  it('a slow first fix is still waiting, not a weak signal', () => {
    expect(gpsAfterError('waiting', TIMEOUT)).toBe('waiting')
  })

  it('no way to locate before the first fix says so', () => {
    expect(gpsAfterError('waiting', UNAVAILABLE)).toBe('unavailable')
  })

  it('losing the signal mid-ride is a weak signal', () => {
    expect(gpsAfterError('ok', TIMEOUT)).toBe('weak')
    expect(gpsAfterError('ok', UNAVAILABLE)).toBe('weak')
    expect(gpsAfterError('weak', TIMEOUT)).toBe('weak')
  })

  it('refused permission is denied', () => {
    expect(gpsAfterError('waiting', DENIED)).toBe('denied')
    expect(gpsAfterError('ok', DENIED)).toBe('denied')
  })
})
