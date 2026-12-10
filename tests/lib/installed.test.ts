import { describe, expect, it } from 'vitest'
import { isRunningInstalled } from '../../src/lib/installed.ts'

const win = (standaloneMedia: boolean, standaloneNav?: boolean) =>
  ({ matchMedia: (q: string) => ({ matches: standaloneMedia && q === '(display-mode: standalone)' }), navigator: { standalone: standaloneNav } }) as never

describe('isRunningInstalled', () => {
  it('is true in standalone display mode', () => expect(isRunningInstalled(win(true))).toBe(true))
  it('is true for an iPhone home-screen app', () => expect(isRunningInstalled(win(false, true))).toBe(true))
  it('is false in a browser tab', () => expect(isRunningInstalled(win(false))).toBe(false))
})
