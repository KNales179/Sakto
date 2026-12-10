import { describe, expect, it } from 'vitest'
import { markerId, parseMarkerId } from '../../src/map/poi-marker.ts'

describe('place marker image names', () => {
  it('name the color group, the icon and the theme, and read back', () => {
    expect(markerId('food', 'fastfood', 'dark')).toBe('sakto-poi-food-fastfood-dark')
    expect(parseMarkerId('sakto-poi-food-fastfood-dark')).toEqual({ group: 'food', icon: 'fastfood', theme: 'dark' })
  })
  it('ignore names that are not Sakto place markers', () => {
    expect(parseMarkerId('sakto-dot')).toBeNull()
    expect(parseMarkerId('sakto-poi-food-nosuchicon-light')).toBeNull()
    expect(parseMarkerId('sakto-poi-nosuchgroup-fastfood-light')).toBeNull()
    expect(parseMarkerId('sakto-poi-food-fastfood-sepia')).toBeNull()
  })
})
