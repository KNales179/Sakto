// The Split S coin as a real 3D disc, ported from the brand board's generator (anims8.py `pose("x", …)`).
// A pose is how far the coin has turned end over end; the near face, the edge band and the far face follow.
export const REST_ROT = 21.37 // the coin's resting turn, degrees
export const REST_TILT = 67 // the coin's resting tilt, degrees
export const T_THICK = 2.82 // thickness of the coin, in logo units
export const SHIFT = 1.3 // the coin's centre sits this far below the logo's centre
export const TOP_ARC = 'M65.4 23.8 A17 17 0 0 0 33.37 34.53'
export const BOT_ARC = 'M66.91 67.22 A17 17 0 0 1 34.6 76.2'

export interface Pose {
  g: 1 | -1 // 1: the ₱ face is toward you, -1: the sun side is
  sx: number
  sy: number
  F: [number, number]
  E: [number, number]
  M: [number, number]
  band: [number, number]
  stx: number
  sty: number
}

export function pose(angleDeg: number): Pose {
  const a = (((angleDeg % 360) + 360) % 360) * (Math.PI / 180)
  const s = Math.sin(a)
  const co = Math.cos(a)
  const g = co >= 0 ? 1 : -1
  const sx = 1
  const sy = Math.max(Math.abs(co), 0.015)
  const band: [number, number] = [46 - 0.9 * Math.min(1, Math.abs(co)), T_THICK * Math.abs(s)] // a hair short of the rim
  const ny = -s
  const off: [number, number] = [0, (g * T_THICK) / 2 * ny]
  const st = (k: number) => (k < 1 ? Math.min(k ** -0.5, 1.585) : 1) // keeps the ₱ readable, never stretched face-on
  return { g, sx, sy, F: [off[0], SHIFT + off[1]], E: [-off[0], SHIFT - off[1]], M: [0, SHIFT], band, stx: st(sx), sty: st(sy) }
}

export interface CoinParts {
  F: SVGGElement
  E: SVGGElement
  M: SVGGElement
  Fx: SVGGElement
  Fr: SVGGElement
  Bk: SVGGElement
}

const f = (n: number) => n.toFixed(3)

export function applyPose(p: CoinParts, angleDeg: number): void {
  const P = pose(angleDeg)
  p.F.style.transform = `translate(${f(P.F[0])}px,${f(P.F[1])}px) scale(${f(P.sx)},${f(P.sy)})`
  p.E.style.transform = `translate(${f(P.E[0])}px,${f(P.E[1])}px) scale(${f(P.sx)},${f(P.sy)})`
  p.M.style.transform = `translate(${f(P.M[0])}px,${f(P.M[1])}px) scale(${f(Math.max(P.band[0], 0.001))},${f(Math.max(P.band[1], 0.001))})`
  p.Fx.style.transform = `scale(${f(P.stx)},${f(P.sty)})`
  p.Fr.style.opacity = P.g > 0 ? '1' : '0'
  p.Bk.style.opacity = P.g > 0 ? '0' : '1'
}
