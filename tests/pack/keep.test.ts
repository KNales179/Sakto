// The browser may clear a site's storage when the phone runs low on space. Sakto asks it to keep the Lucena download.
import { describe, expect, it } from 'vitest'
import { askToKeep } from '../../src/pack/keep.ts'

const storage = (persisted: boolean, answer: boolean | (() => never)) => {
  let asked = 0
  return {
    get asked() {
      return asked
    },
    persisted: async () => persisted,
    persist: async () => {
      asked++
      return typeof answer === 'function' ? answer() : answer
    },
  }
}

describe('askToKeep', () => {
  it('does not ask again once the browser keeps it', async () => {
    const s = storage(true, false)
    expect(await askToKeep(s)).toBe(true)
    expect(s.asked).toBe(0)
  })

  it('asks when it is not kept yet, and gives the answer', async () => {
    const yes = storage(false, true)
    expect(await askToKeep(yes)).toBe(true)
    expect(yes.asked).toBe(1)
    expect(await askToKeep(storage(false, false))).toBe(false)
  })

  it('is false where the browser has no such request', async () => {
    expect(await askToKeep(undefined)).toBe(false)
    expect(await askToKeep({} as never)).toBe(false)
  })

  it('is false when the request fails', async () => {
    const broken = storage(false, () => {
      throw new Error('denied')
    })
    expect(await askToKeep(broken)).toBe(false)
  })
})
