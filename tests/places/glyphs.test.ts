import { describe, expect, it } from 'vitest'
import { GLYPHS } from '../../src/places/glyphs.ts'

// Walks an SVG path and returns every point it moves or draws to, in absolute coordinates.
function pathPoints(d: string): [number, number][] {
  const tokens = d.match(/[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []
  const pts: [number, number][] = []
  let x = 0
  let y = 0
  let sx = 0
  let sy = 0
  let cmd = ''
  let i = 0
  const num = () => {
    const t = tokens[i++]
    if (t === undefined || /[a-z]/i.test(t)) throw new Error(`expected a number in "${d}"`)
    return Number(t)
  }
  const ARGS: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 }
  while (i < tokens.length) {
    if (/[a-z]/i.test(tokens[i])) cmd = tokens[i++]
    else if (!cmd) throw new Error(`path must start with a command: "${d}"`)
    const rel = cmd === cmd.toLowerCase()
    const c = cmd.toLowerCase()
    if (c === 'z') {
      x = sx
      y = sy
      continue
    }
    const a = Array.from({ length: ARGS[c] }, num)
    const [nx, ny] =
      c === 'h' ? [rel ? x + a[0] : a[0], y] : c === 'v' ? [x, rel ? y + a[0] : a[0]] : [rel ? x + a.at(-2)! : a.at(-2)!, rel ? y + a.at(-1)! : a.at(-1)!]
    x = nx
    y = ny
    if (c === 'm') {
      sx = x
      sy = y
      cmd = rel ? 'l' : 'L' // further pairs after a move are lines
    }
    pts.push([x, y])
  }
  return pts
}

describe('place icon glyphs', () => {
  const keys = Object.keys(GLYPHS) as (keyof typeof GLYPHS)[]

  it('has a glyph for every icon', () => expect(keys.length).toBeGreaterThanOrEqual(20))

  it.each(keys)('%s is a well-formed path inside the 24-unit box, clear of the edge', (key) => {
    for (const part of GLYPHS[key]) {
      const pts = pathPoints(part.d)
      expect(pts.length).toBeGreaterThanOrEqual(2)
      for (const [px, py] of pts) {
        expect(px, `${key} x`).toBeGreaterThanOrEqual(1.5)
        expect(px, `${key} x`).toBeLessThanOrEqual(22.5)
        expect(py, `${key} y`).toBeGreaterThanOrEqual(1.5)
        expect(py, `${key} y`).toBeLessThanOrEqual(22.5)
      }
    }
  })
})
