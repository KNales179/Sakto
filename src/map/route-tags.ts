// Where each way to go gets its fare tag on the map: the point where it runs farthest from the other ways, so a
// tag never sits on a stretch they share. One way alone has its tag halfway along.
import { distanceToLineM, haversineM } from '../geo/distance.ts'

type LonLat = [number, number]

/** Points every `stepM` along a line, its corners included. */
function along(line: LonLat[], stepM: number): { at: LonLat; m: number }[] {
  const out: { at: LonLat; m: number }[] = line.length ? [{ at: line[0], m: 0 }] : []
  let m = 0
  for (let k = 1; k < line.length; k++) {
    const [a, b] = [line[k - 1], line[k]]
    const len = haversineM(a[0], a[1], b[0], b[1])
    for (let s = stepM; s < len; s += stepM) out.push({ at: [a[0] + ((b[0] - a[0]) * s) / len, a[1] + ((b[1] - a[1]) * s) / len], m: m + s })
    m += len
    out.push({ at: b, m })
  }
  return out
}

export function tagPoints(lines: LonLat[][], stepM = 20): LonLat[] {
  return lines.map((line, i) => {
    const points = along(line, stepM)
    const others = lines.filter((_, j) => j !== i)
    if (!others.length) {
      const half = (points.at(-1)?.m ?? 0) / 2
      return points.reduce((best, p) => (Math.abs(p.m - half) < Math.abs(best.m - half) ? p : best), points[0]).at
    }
    let best = points[0]
    let bestM = -1
    for (const p of points) {
      const away = Math.min(...others.map((o) => distanceToLineM(p.at, o)))
      if (away > bestM) {
        bestM = away
        best = p
      }
    }
    return best.at
  })
}
