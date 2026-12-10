import { describe, expect, it } from 'vitest'
import { MAP_GROUNDS } from '../../src/map/style.ts'
import { CATEGORIES, categoryLabel, categoryOf, GROUP_COLORS, MAP_KINDS } from '../../src/places/categories.ts'
import { GLYPHS } from '../../src/places/glyphs.ts'

// WCAG relative luminance and contrast, for checking the map's label and icon colors.
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('place categories', () => {
  it('every category has an icon that exists and a name in both languages', () => {
    for (const [kind, c] of Object.entries(CATEGORIES)) {
      expect(GLYPHS[c.icon], kind).toBeDefined()
      expect(c.en.trim(), kind).not.toBe('')
      expect(c.fil.trim(), kind).not.toBe('')
    }
  })

  it('the map shows the places people ask a tricycle to take them to', () => {
    for (const kind of ['fast_food', 'restaurant', 'supermarket', 'convenience', 'mall', 'pharmacy', 'hospital', 'bank', 'atm', 'school', 'place_of_worship', 'fuel', 'bus_station'])
      expect(MAP_KINDS, kind).toContain(kind)
  })

  it('the map leaves out street furniture and areas (areas have their own labels)', () => {
    for (const kind of ['bench', 'crossing', 'milestone', 'turning_circle', 'administrative', 'barangay', 'neighbourhood', 'parking'])
      expect(MAP_KINDS, kind).not.toContain(kind)
  })

  it('names a kind in the chosen language', () => {
    expect(categoryLabel('pharmacy', 'en')).toBe('Pharmacy')
    expect(categoryLabel('pharmacy', 'fil')).toBe('Botika')
    expect(categoryLabel('barangay', 'fil')).toBe('Barangay')
  })

  it('an unknown kind still gets a readable name and a plain icon', () => {
    expect(categoryLabel('car_wash', 'en')).toBe('Car wash')
    expect(categoryOf('car_wash').icon).toBe('dot')
  })

  for (const theme of ['light', 'dark'] as const) {
    // A label can land on any ground: open land, a neighbourhood, a school's grounds, a wood, a building's roof.
    it(`labels are readable on every ground of the ${theme} map (4.5:1) and icons stand out from their circle (3:1)`, () => {
      for (const [group, c] of Object.entries(GROUP_COLORS[theme])) {
        expect(contrast(c.glyph, c.fill), `${group} icon`).toBeGreaterThanOrEqual(3)
        for (const [ground, color] of Object.entries(MAP_GROUNDS[theme])) {
          expect(contrast(c.text, color), `${group} label on ${ground}`).toBeGreaterThanOrEqual(4.5)
          expect(contrast(c.fill, color), `${group} circle on ${ground}`).toBeGreaterThanOrEqual(3)
        }
      }
    })
  }

  it('no category looks like the pickup (blue) or destination (red) pin', () => {
    // The pins are #0038a8 and #ce1126 in light, #6f95ff and #ff4a5c in dark.
    // Hue of a clearly colored circle; -1 for a muted gray-blue, which reads as neither pin.
    const hue = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      const max = Math.max(r, g, b)
      const d = max - Math.min(r, g, b)
      if (d / max < 0.35) return -1
      const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
      return (h * 60 + 360) % 360
    }
    const near = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b)) < 18
    for (const theme of ['light', 'dark'] as const) {
      for (const [group, c] of Object.entries(GROUP_COLORS[theme])) {
        const h = hue(c.fill)
        if (h < 0) continue
        expect(near(h, hue('#0038a8')), `${theme} ${group} vs pickup blue`).toBe(false)
        expect(near(h, hue('#ce1126')), `${theme} ${group} vs destination red`).toBe(false)
      }
    }
  })
})
