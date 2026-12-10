// The Split S: two blue arcs with the gold peso coin as the middle stroke. Parts are exposed for animation.
import { forwardRef, useId, useImperativeHandle, useLayoutEffect, useRef } from 'react'
import { applyPose, BOT_ARC, REST_ROT, REST_TILT, TOP_ARC, type CoinParts } from './coin.ts'

export interface LogoParts extends CoinParts {
  top: SVGGElement
  bot: SVGGElement
  arcs: SVGGElement
  pos: SVGGElement
  shine: SVGRectElement
  sp1: SVGGElement
  sp2: SVGGElement
}

const SPARK = 'M0 -6 C1 -1.5 1.5 -1 6 0 C1.5 1 1 1.5 0 6 C-1 1.5 -1.5 1 -6 0 C-1.5 -1 -1 -1.5 0 -6 Z'
const ORG = { transformOrigin: '50px 50px' }
const RAYS = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4)

export const LogoMark = forwardRef<LogoParts, { size: number; label?: string; sparks?: boolean }>(function LogoMark(
  { size, label = 'Sakto', sparks = false },
  ref,
) {
  const id = useId().replace(/:/g, '')
  const r = useRef<Partial<LogoParts>>({})
  const set = (k: keyof LogoParts) => (el: SVGGElement | SVGRectElement | null) => {
    if (el) (r.current as Record<string, unknown>)[k] = el
  }
  useImperativeHandle(ref, () => r.current as LogoParts)
  useLayoutEffect(() => applyPose(r.current as CoinParts, REST_TILT), [])

  const arc = (d: string) => <path d={d} fill="none" stroke={`url(#arc${id})`} strokeWidth={15} />
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={label} style={{ overflow: 'visible', display: 'block', flex: 'none' }}>
      <defs>
        <linearGradient id={`arc${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--a1)' }} />
          <stop offset="1" style={{ stopColor: 'var(--a2)' }} />
        </linearGradient>
        <linearGradient id={`coin${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--c1)' }} />
          <stop offset="0.55" style={{ stopColor: 'var(--c2)' }} />
          <stop offset="1" style={{ stopColor: 'var(--c3)' }} />
        </linearGradient>
        <clipPath id={`face${id}`}>
          <circle cx="0" cy="0" r="23" />
        </clipPath>
      </defs>
      <g ref={set('arcs')} style={ORG}>
        <g ref={set('top')} style={ORG}>{arc(TOP_ARC)}</g>
      </g>
      <g ref={set('pos')} style={ORG}>
        <g transform="translate(50 50)">
          <g style={{ transform: `rotate(${REST_ROT}deg)` }}>
            <g ref={set('E')} className="fb">
              <circle r="23" style={{ fill: 'var(--edge)' }} />
            </g>
            <g ref={set('M')} className="fb">
              <rect x="-0.5" y="-0.5" width="1" height="1" style={{ fill: 'var(--edge)' }} />
            </g>
            <g ref={set('F')} className="fb">
              <circle r="23" fill={`url(#coin${id})`} />
              <ellipse rx="18.4" ry="16.88" fill="none" strokeWidth="1.4" style={{ stroke: 'var(--rim)' }} />
              <path d="M-16 -8.18 A18.4 16.88 0 0 1 2 -16.62" fill="none" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="1.6" strokeLinecap="round" />
              <g ref={set('Fx')} className="fb">
                <g ref={set('Fr')}>
                  <text x="0" y="0.8" textAnchor="middle" dominantBaseline="central" style={{ fill: 'var(--glyph)', fontFamily: 'DM Sans Variable, sans-serif', fontWeight: 700, fontSize: 13 }}>
                    ₱
                  </text>
                </g>
                <g ref={set('Bk')} style={{ opacity: 0 }}>
                  <circle r="5" style={{ fill: 'var(--glyph)' }} />
                  {RAYS.map((a) => (
                    <line key={a} x1={7.5 * Math.cos(a)} y1={7.5 * Math.sin(a)} x2={11 * Math.cos(a)} y2={11 * Math.sin(a)} strokeWidth="1.8" strokeLinecap="round" style={{ stroke: 'var(--glyph)' }} />
                  ))}
                </g>
              </g>
              <g clipPath={`url(#face${id})`}>
                <rect ref={set('shine')} x="-4" y="-34" width="8" height="68" fill="#ffffff" opacity="0.55" style={{ transform: 'translateX(-42px) skewX(-24deg)' }} />
              </g>
            </g>
          </g>
        </g>
      </g>
      <g style={ORG}>
        <g ref={set('bot')} style={ORG}>{arc(BOT_ARC)}</g>
      </g>
      {sparks && (
        <>
          <g transform="translate(38 43)">
            <g ref={set('sp1')} className="fb" style={{ opacity: 0 }}>
              <path d={SPARK} fill="#ffffff" strokeWidth="0.8" style={{ stroke: 'var(--spark)' }} />
            </g>
          </g>
          <g transform="translate(63 55) scale(0.7)">
            <g ref={set('sp2')} className="fb" style={{ opacity: 0 }}>
              <path d={SPARK} fill="#ffffff" strokeWidth="0.8" style={{ stroke: 'var(--spark)' }} />
            </g>
          </g>
        </>
      )}
    </svg>
  )
})
