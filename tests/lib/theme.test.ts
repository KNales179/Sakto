import { describe, expect, it } from 'vitest'
import { resolveTheme } from '../../src/lib/theme.ts'

describe('resolveTheme', () => {
  it('follows the phone when nothing was picked', () => {
    expect(resolveTheme(null, true)).toBe('dark')
    expect(resolveTheme(null, false)).toBe('light')
  })
  it('a picked theme wins over the phone', () => {
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })
  it('ignores anything else saved', () => expect(resolveTheme('blue', true)).toBe('dark'))
})
