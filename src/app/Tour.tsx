// The welcome card, the guided tour over the map screen, and the written manual in Settings ("How Sakto works").
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useI18n } from '../i18n/index.tsx'
import type { Key } from '../i18n/en.ts'
import { prefersReducedMotion } from '../lib/installed.ts'
import { placeBubble, TOUR, type Box, type Placed } from './tour.ts'
import { Modal } from './ui.tsx'

const PAD = 6 // breathing room around the lit-up part

/** The first visible element marked data-tour="name". */
function findTarget(name: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) return el
  }
  return null
}

/** Offered once, after the first setup: take the tour now, or skip it (it stays in Settings). */
export function WelcomeCard({ onTour, onSkip }: { onTour: () => void; onSkip: () => void }) {
  const { t } = useI18n()
  return (
    <Modal title={t('welcomeTitle')} onClose={onSkip} closeLabel={t('close')}>
      <div className="flex flex-col gap-4 text-[15px] leading-relaxed">
        <p>{t('welcomeBody')}</p>
        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <button type="button" autoFocus onClick={onTour} className="flex-1 rounded-full bg-blue py-3 font-semibold text-panel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue">
            {t('welcomeTour')}
          </button>
          <button type="button" onClick={onSkip} className="flex-1 rounded-full bg-bg py-3 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue">
            {t('welcomeSkip')}
          </button>
        </div>
      </div>
    </Modal>
  )
}

/**
 * The tour: a spotlight on one part of the map screen at a time, with a card beside it. Steps whose part isn't on
 * screen are left out. Taps on the dimmed map do nothing; Escape closes, the arrow keys step through.
 */
export function Tour({ onClose }: { onClose: () => void }) {
  const { t } = useI18n()
  const [steps] = useState(() => TOUR.filter((s) => s.target === null || findTarget(s.target)))
  const [i, setI] = useState(0)
  const [box, setBox] = useState<Box | null>(null)
  const [placed, setPlaced] = useState<Placed | null>(null)
  const bubble = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const step = steps[i]
  const last = i === steps.length - 1

  const measure = useCallback(() => {
    const el = step.target ? findTarget(step.target) : null
    const r = el?.getBoundingClientRect()
    const b: Box | null = r ? { left: r.left - PAD, top: r.top - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 } : null
    setBox(b)
    const card = bubble.current
    if (card) setPlaced(placeBubble(b, { w: card.offsetWidth, h: card.offsetHeight }, { w: innerWidth, h: innerHeight }))
  }, [step])

  useLayoutEffect(() => {
    measure()
    next.current?.focus()
  }, [measure])
  useEffect(() => {
    addEventListener('resize', measure)
    return () => removeEventListener('resize', measure)
  }, [measure])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') setI((n) => Math.min(n + 1, steps.length - 1))
      else if (e.key === 'ArrowLeft') setI((n) => Math.max(n - 1, 0))
    }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [onClose, steps.length])

  const glide = prefersReducedMotion() ? '' : 'transition-[left,top,width,height] duration-300 ease-out'
  return createPortal(
    <div className="fixed inset-0 z-50" onClick={(e) => e.stopPropagation()}>
      {/* The dim: a spotlight's huge shadow, or the whole screen for a card in the middle. */}
      {box ? (
        <div aria-hidden className={`pointer-events-none absolute rounded-[22px] shadow-[0_0_0_9999px_rgb(4_8_20/0.62)] ring-2 ring-gold ${glide}`} style={box} />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-[rgb(4_8_20/0.62)]" />
      )}
      <div
        ref={bubble}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        className={`absolute w-[min(340px,calc(100vw-24px))] rounded-2xl bg-panel p-4 text-ink shadow-[0_12px_32px_rgb(0_0_0/0.3)] ${glide} ${placed ? '' : 'invisible'}`}
        style={placed ? { left: placed.left, top: placed.top } : { left: 12, top: 12 }}
      >
        <p className="text-xs font-medium text-ink/60">{t('tourStep', { n: i + 1, total: steps.length })}</p>
        <h2 id="tour-title" className="mt-1 font-display text-lg leading-tight font-semibold">
          {t(step.title)}
        </h2>
        <p id="tour-body" className="mt-1.5 text-[15px] leading-relaxed text-ink/80">
          {t(step.body)}
        </p>
        <div className="mt-4 flex items-center gap-2">
          {!last && (
            <button type="button" onClick={onClose} className="mr-auto rounded-full px-2 py-2 text-sm font-medium text-ink/70 hover:text-ink focus-visible:outline-2 focus-visible:outline-blue">
              {t('tourSkip')}
            </button>
          )}
          {i > 0 && (
            <button type="button" onClick={() => setI(i - 1)} className={`rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-line focus-visible:outline-2 focus-visible:outline-blue ${last ? 'mr-auto' : ''}`}>
              {t('tourBack')}
            </button>
          )}
          <button
            ref={next}
            type="button"
            onClick={() => (last ? onClose() : setI(i + 1))}
            className="rounded-full bg-blue px-5 py-2 text-sm font-semibold text-panel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
          >
            {t(last ? 'tourDone' : 'tourNext')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

const MANUAL: { q: Key; a: Key }[] = [
  { q: 'man1q', a: 'man1a' },
  { q: 'man2q', a: 'man2a' },
  { q: 'man3q', a: 'man3a' },
  { q: 'man4q', a: 'man4a' },
  { q: 'man5q', a: 'man5a' },
  { q: 'man6q', a: 'man6a' },
  { q: 'man7q', a: 'man7a' },
]

/** Settings → How Sakto works: replay the tour, and the short manual. */
export function Manual({ onTour }: { onTour: () => void }) {
  const { t } = useI18n()
  return (
    <div className="flex flex-col gap-3">
      <button type="button" onClick={onTour} className="rounded-full bg-blue py-2.5 text-sm font-semibold text-panel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue">
        {t('manualTour')}
      </button>
      <div className="flex flex-col divide-y divide-line">
        {MANUAL.map(({ q, a }) => (
          <details key={q} className="group py-2.5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-medium marker:hidden">
              {t(q)}
              <svg aria-hidden viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-none text-blue transition-transform group-open:rotate-180 motion-reduce:transition-none">
                <path d="M4 6l4 4 4-4" />
              </svg>
            </summary>
            <p className="mt-1.5 text-sm leading-relaxed text-ink/75">{t(a)}</p>
          </details>
        ))}
      </div>
    </div>
  )
}
