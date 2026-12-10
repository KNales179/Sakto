import { describe, expect, it } from 'vitest'
import { lucenaStyle, MAP_GROUNDS } from '../../src/map/style'

const POLYGONS_ONLY = ['==', ['geometry-type'], 'Polygon']
const LINES_ONLY = ['==', ['geometry-type'], 'LineString']

// Protomaps keeps river centre-lines in the same `water` layer as river areas (and cliffs in `earth`).
// A fill layer closes any line it is given into a shape, which floods the land along a winding river.
const hasFilter = (filter: unknown, part: unknown[]): boolean =>
  JSON.stringify(filter) === JSON.stringify(part) ||
  (Array.isArray(filter) && filter[0] === 'all' && filter.slice(1).some((f) => JSON.stringify(f) === JSON.stringify(part)))

describe('lucenaStyle', () => {
  for (const theme of ['light', 'dark'] as const) {
    const layers = lucenaStyle('https://example.test/packs/lucena', theme).layers

    it(`fills only polygons (${theme})`, () => {
      const fills = layers.filter((l) => l.type === 'fill' || l.type === 'fill-extrusion')
      expect(fills.length).toBeGreaterThan(0)
      for (const l of fills) expect(hasFilter((l as { filter?: unknown }).filter, POLYGONS_ONLY), l.id).toBe(true)
    })

    it(`draws rivers and streams as lines (${theme})`, () => {
      const lines = layers.filter((l) => l.type === 'line' && (l as { 'source-layer'?: string })['source-layer'] === 'water')
      expect(lines).toHaveLength(1)
      expect(hasFilter((lines[0] as { filter?: unknown }).filter, LINES_ONLY)).toBe(true)
    })
  }
})

describe('lucenaStyle places', () => {
  const layers = lucenaStyle('https://example.test/packs/lucena', 'light').layers
  const pois = layers.find((l) => l.id === 'pois') as { type: string; 'source-layer': string; filter: unknown; layout: Record<string, unknown> } | undefined
  const shows = JSON.stringify(pois?.filter)

  it('draws named shops, food, banks and the like from the map file', () => {
    expect(pois?.type).toBe('symbol')
    expect(pois?.['source-layer']).toBe('pois')
    expect(shows).toContain('"has","name"')
    for (const kind of ['fast_food', 'supermarket', 'convenience', 'pharmacy', 'bank', 'hospital', 'school', 'mall']) expect(shows, kind).toContain(`"${kind}"`)
  })
  it('leaves out street furniture', () => {
    for (const kind of ['bench', 'crossing', 'milestone', 'turning_circle', 'administrative']) expect(shows, kind).not.toContain(`"${kind}"`)
  })
  it("respects each place's own zoom so the map stays readable", () => expect(shows).toContain('"min_zoom"'))
  it('gives each kind its category marker, and keeps the marker when the name does not fit', () => {
    const icons = JSON.stringify(pois?.layout['icon-image'])
    for (const id of ['sakto-poi-food-fastfood-light', 'sakto-poi-money-peso-light', 'sakto-poi-shop-cart-light', 'sakto-poi-health-pharmacy-light'])
      expect(icons, id).toContain(`"${id}"`)
    expect(pois?.layout['text-optional']).toBe(true)
  })
  it('paints markers for the theme in use', () => {
    const dark = lucenaStyle('https://example.test/packs/lucena', 'dark').layers.find((l) => l.id === 'pois') as typeof pois
    expect(JSON.stringify(dark?.layout['icon-image'])).toContain('"sakto-poi-food-fastfood-dark"')
    expect(JSON.stringify(dark?.layout['icon-image'])).not.toContain('-light"')
  })
  it('lets landmarks win a crowded spot: lower rank sorts first within a zoom level', () => {
    const key = JSON.stringify(pois?.layout['symbol-sort-key'])
    expect(key).toContain('"min_zoom"')
    expect(key).toContain('"mall"')
  })
  it('sits under the road and place names', () => {
    const at = (id: string) => layers.findIndex((l) => l.id === id)
    expect(at('pois')).toBeLessThan(at('road-labels'))
  })
})

type Layer = { id: string; type: string; 'source-layer'?: string; minzoom?: number; filter?: unknown; paint?: Record<string, unknown>; layout?: Record<string, unknown> }
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('lucenaStyle zoomed out: the town still reads', () => {
  for (const theme of ['light', 'dark'] as const) {
    const layers = lucenaStyle('https://example.test/packs/lucena', theme).layers as Layer[]

    it(`shades neighbourhoods, schools, hospitals, farmland, woods and mangroves (${theme})`, () => {
      const areas = layers.filter((l) => l.type === 'fill' && l['source-layer'] === 'landuse').map((l) => JSON.stringify(l.filter)).join(' ')
      for (const kind of ['residential', 'school', 'hospital', 'farmland', 'wood', 'wetland', 'park']) expect(areas, kind).toContain(`"${kind}"`)
    })

    it(`draws trunk and primary roads apart from the other main roads (${theme})`, () => {
      const main = layers.find((l) => l.id === 'roads-main')
      const other = layers.find((l) => l.id === 'roads-major')
      expect(JSON.stringify(main?.filter)).toContain('"trunk"')
      expect(JSON.stringify(main?.filter)).toContain('"primary"')
      expect(main?.paint?.['line-color']).not.toEqual(other?.paint?.['line-color'])
    })

    // The map screen slips the route in just before the first name, so it sits over every road and under every name.
    it(`draws every name and marker after every area, river and road (${theme})`, () => {
      const firstName = layers.findIndex((l) => l.type === 'symbol')
      expect(firstName).toBeGreaterThan(0)
      expect(layers.slice(firstName).map((l) => l.type)).not.toContain('line')
      expect(layers.slice(firstName).every((l) => l.type === 'symbol')).toBe(true)
    })

    it(`names the main roads from zoom 13, and the rivers (${theme})`, () => {
      const roadNames = layers.filter((l) => l.type === 'symbol' && l['source-layer'] === 'roads')
      expect(Math.min(...roadNames.map((l) => l.minzoom ?? 0))).toBeLessThanOrEqual(13)
      const rivers = layers.find((l) => l.type === 'symbol' && l['source-layer'] === 'water')
      expect(JSON.stringify(rivers?.filter)).toContain('"river"')
    })
  }

  it('gives every road an edge that shows against the light land', () => {
    const casings = (lucenaStyle('https://example.test/packs/lucena', 'light').layers as Layer[]).filter((l) => l.id.startsWith('roads-') && l.id.endsWith('-casing'))
    expect(casings.length).toBeGreaterThanOrEqual(3)
    for (const l of casings) expect(contrast(String(l.paint?.['line-color']), MAP_GROUNDS.light.land), l.id).toBeGreaterThanOrEqual(1.4)
  })
})
