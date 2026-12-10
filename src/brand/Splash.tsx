// The splash: intro (the Toss), idle (shine, hop and one flip, looping until the app is ready, at least 0.7 s),
// outro (the name drops, the arcs twist out, the coin flips twice while the screen closes in a circle onto it).
// Once per session; a tap or key skips to the hand-off; nobody who asks for less motion sees it.
import gsap from 'gsap'
import { useLayoutEffect, useRef } from 'react'
import { prefersReducedMotion } from '../lib/installed.ts'
import { useI18n } from '../i18n/index.tsx'
import { applyPose, REST_ROT, REST_TILT, SHIFT } from './coin.ts'
import { LogoMark, type LogoParts } from './LogoMark.tsx'

const SEEN = 'sakto.splash'
const LOGO = 140

export function shouldShowSplash(): boolean {
  try {
    return !prefersReducedMotion() && sessionStorage.getItem(SEEN) !== '1'
  } catch {
    return false
  }
}

/** Turns the coin end over end at a steady speed, from rest to rest. */
function flip(parts: LogoParts, turns: number, duration: number) {
  const s = { a: REST_TILT }
  return gsap.to(s, { a: REST_TILT + 360 * turns, duration, ease: 'none', onUpdate: () => applyPose(parts, s.a) })
}

export function Splash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const { t } = useI18n()
  const logo = useRef<LogoParts>(null)
  const root = useRef<HTMLDivElement>(null)
  const word = useRef<HTMLDivElement>(null)
  const tag = useRef<HTMLDivElement>(null)
  const readyRef = useRef(ready)
  readyRef.current = ready
  const done = useRef(false)

  const finish = () => {
    if (done.current) return
    done.current = true
    onDone()
  }

  useLayoutEffect(() => {
    // Seen as soon as it starts: a reload halfway through doesn't play it again this session.
    try {
      sessionStorage.setItem(SEEN, '1')
    } catch {
      /* ignore */
    }
    const p = logo.current!
    const rad = (REST_ROT * Math.PI) / 180
    // The coin's centre on screen, for the closing circle.
    const box = root.current!.querySelector('svg')!.getBoundingClientRect()
    const cx = box.left + (LOGO * (50 - SHIFT * Math.sin(rad))) / 100
    const cy = box.top + (LOGO * (50 + SHIFT * Math.cos(rad))) / 100
    const far = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)) + 20
    const circle = (r: number) => `circle(${r}px at ${cx}px ${cy}px)`
    gsap.set(root.current, { clipPath: circle(far) })

    const arcs = [p.top, p.bot]
    gsap.set(arcs, { svgOrigin: '50 50' }) // turn about the logo's centre, not the arc's own box
    gsap.set(arcs, { rotate: -100, scale: 0.7, opacity: 0 })
    gsap.set(p.pos, { y: 46, opacity: 0 })
    gsap.set([word.current, tag.current], { opacity: 0 })
    gsap.set(word.current, { y: 14 })
    gsap.set(tag.current, { y: 10 })

    const intro = gsap.timeline()
    intro
      .to(p.pos, { opacity: 1, duration: 0.01 }, 0.2)
      .to(p.pos, { y: 49, duration: 0.15, ease: 'sine.inOut' }, 0.2)
      .to(p.pos, { y: -36, duration: 0.75, ease: 'power2.out' }, 0.35)
      .to(p.pos, { y: 0, duration: 0.7, ease: 'power2.in' }, 1.1)
      .to(p.pos, { y: -2.2, duration: 0.125, ease: 'power2.out' }, 1.8)
      .to(p.pos, { y: 0, duration: 0.125, ease: 'power2.in' }, 1.925)
      .add(flip(p, 3, 1.45), 0.35)
      .to(arcs, { rotate: 4, scale: 1.02, opacity: 1, duration: 0.5, ease: 'power3.out' }, 1.85)
      .to(arcs, { rotate: 0, scale: 1, duration: 0.25, ease: 'sine.inOut' }, 2.35)
      .fromTo(p.sp1, { scale: 0, rotate: 0, opacity: 0 }, { scale: 1.15, rotate: 45, opacity: 1, duration: 0.2 }, 2.45)
      .to(p.sp1, { scale: 0, rotate: 90, opacity: 0, duration: 0.3 }, 2.65)
      .fromTo(p.sp2, { scale: 0, rotate: 0, opacity: 0 }, { scale: 1.1, rotate: 45, opacity: 1, duration: 0.2 }, 2.6)
      .to(p.sp2, { scale: 0, rotate: 90, opacity: 0, duration: 0.3 }, 2.8)
      .to(word.current, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' }, 2.7)
      .to(tag.current, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' }, 2.85)

    // Idle: a light sweep, a hop with one flip, another sweep. 3.2 s a cycle. The hop is 1.2–1.9 s into it.
    const shine = () => gsap.fromTo(p.shine, { x: -42, skewX: -24 }, { x: 42, skewX: -24, duration: 0.8, ease: 'power2.inOut' })
    const idle = gsap.timeline({ paused: true, repeat: -1 })
    idle
      .add(shine(), 0.3)
      .to(p.pos, { y: -15, duration: 0.35, ease: 'power2.out' }, 1.2)
      .to(p.pos, { y: 0, duration: 0.35, ease: 'power2.in' }, 1.55)
      .add(flip(p, 1, 0.7), 1.2)
      .to(p.pos, { y: -1.4, duration: 0.1, ease: 'power2.out' }, 1.9)
      .to(p.pos, { y: 0, duration: 0.1, ease: 'power2.in' }, 2.0)
      .to(arcs, { scale: 1.03, duration: 0.12, ease: 'power1.out' }, 1.9)
      .to(arcs, { scale: 1, duration: 0.28, ease: 'sine.inOut' }, 2.02)
      .add(shine(), 2.5)
      .set({}, {}, 3.2)

    const outro = () => {
      const tl = gsap.timeline({ onComplete: finish })
      tl.to(tag.current, { opacity: 0, y: 10, duration: 0.35, ease: 'power2.in' }, 0)
        .to(word.current, { opacity: 0, y: 12, duration: 0.4, ease: 'power2.in' }, 0.1)
        .to(arcs, { rotate: -100, scale: 0.7, opacity: 0, duration: 0.55, ease: 'power3.in' }, 0.2)
        .add(flip(p, 2, 1.0), 0.6)
        .to(root.current, { clipPath: circle(37), duration: 0.6, ease: 'power3.in' }, 0.6)
        .to(root.current, { clipPath: circle(0), duration: 0.4, ease: 'power2.in' }, 1.2)
    }

    let idleStart = 0
    const tick = () => {
      if (!idle.isActive()) return
      const tIn = idle.time()
      const elapsed = performance.now() - idleStart
      const restful = tIn < 1.15 || tIn > 2.15 // never leave mid-hop
      if (readyRef.current && elapsed >= 700 && restful) {
        gsap.ticker.remove(tick)
        idle.pause()
        gsap.set(p.shine, { x: -42 })
        outro()
      }
    }
    intro.eventCallback('onComplete', () => {
      idleStart = performance.now()
      idle.play(0)
      gsap.ticker.add(tick)
    })

    const skip = () => finish()
    addEventListener('keydown', skip)
    return () => {
      removeEventListener('keydown', skip)
      gsap.ticker.remove(tick)
      intro.kill()
      idle.kill()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div
      ref={root}
      onPointerDown={finish}
      data-testid="splash"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5"
      style={{ background: 'radial-gradient(120% 70% at 50% 40%, color-mix(in srgb, var(--blue) 9%, var(--bg)), var(--bg) 70%)' }}
      aria-hidden
    >
      <LogoMark ref={logo} size={LOGO} sparks />
      <div className="flex flex-col items-center gap-1.5">
        <div ref={word} className="font-display text-[40px] leading-none font-bold tracking-[-1px] text-ink">
          {t('appName')}
        </div>
        <div ref={tag} className="text-[15px] font-medium text-ink/70">
          {t('tagline')}
        </div>
      </div>
    </div>
  )
}
