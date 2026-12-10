// The Loader: the Split S at about 40 px. While busy the arcs turn and the coin flips end over end at a steady speed;
// when done, the coin finishes its flip, lands exactly at rest, and the arcs settle.
import gsap from 'gsap'
import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../lib/installed.ts'
import { applyPose, REST_TILT } from './coin.ts'
import { LogoMark, type LogoParts } from './LogoMark.tsx'

export function Loader({ busy, size = 40 }: { busy: boolean; size?: number }) {
  const logo = useRef<LogoParts>(null)
  const state = useRef({ a: REST_TILT, r: 0 })

  useEffect(() => {
    const p = logo.current!
    const s = state.current
    const arcs = [p.top, p.bot]
    // SVG parts turn about the logo's centre (50, 50), not their own boxes.
    gsap.set([...arcs, p.pos], { svgOrigin: '50 50' })
    if (prefersReducedMotion()) return
    if (busy) {
      gsap.to(p.pos, { scale: 0.72, duration: 0.3, ease: 'power2.out' })
      const spin = gsap.to(s, { r: '+=360', duration: 1.6, ease: 'none', repeat: -1, onUpdate: () => gsap.set(arcs, { rotate: s.r }) })
      const coin = gsap.to(s, { a: '+=360', duration: 0.8, ease: 'none', repeat: -1, onUpdate: () => applyPose(p, s.a) })
      return () => {
        spin.kill()
        coin.kill()
        // Land: finish the current turn at the same steady speed, then settle.
        const toRest = REST_TILT + Math.ceil((s.a - REST_TILT) / 360) * 360
        gsap.to(s, { a: toRest, duration: ((toRest - s.a) / 360) * 0.8, ease: 'none', onUpdate: () => applyPose(p, s.a) })
        const toArc = Math.ceil(s.r / 360) * 360
        gsap.to(s, { r: toArc + 16, duration: 0.5, ease: 'power2.out', onUpdate: () => gsap.set(arcs, { rotate: s.r }) })
        gsap.to(s, { r: toArc, duration: 0.3, delay: 0.5, ease: 'sine.inOut', onUpdate: () => gsap.set(arcs, { rotate: s.r }) })
        gsap.to(p.pos, { scale: 1.06, duration: 0.4, ease: 'power2.out' })
        gsap.to(p.pos, { scale: 1, duration: 0.3, delay: 0.4, ease: 'sine.inOut' })
      }
    }
  }, [busy])

  return <LogoMark ref={logo} size={size} label="" />
}

/** The Loader beside a slim red progress bar, a percentage and a status line. `progress` null = no percentage. */
export function ProgressRow({ busy, progress, title, detail }: { busy: boolean; progress: number | null; title: string; detail?: string }) {
  const pct = progress === null ? null : Math.round(Math.max(0, Math.min(1, progress)) * 100)
  return (
    <div className="flex w-full items-center gap-3.5 rounded-[18px] bg-panel px-4 py-3.5 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.25)]" role="status" aria-live="polite">
      <Loader busy={busy} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex justify-between gap-2 text-[15px] font-medium">
          <span className="min-w-0 leading-snug text-pretty">{title}</span>
          {pct !== null && <span className="tabular font-bold">{pct}%</span>}
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-red transition-[width] duration-200" style={{ width: `${pct ?? (busy ? 0 : 100)}%` }} />
        </div>
        {detail && <div className="tabular text-xs opacity-65">{detail}</div>}
      </div>
    </div>
  )
}
