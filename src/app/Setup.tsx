// First open: choose the language, then download the Lucena pack once (or wait for a connection to do it). The download
// screen says what the pack brings and why, and ticks off each part as its file lands and passes its check.
import { useEffect, useRef, useState } from 'react'
import { ProgressRow } from '../brand/Loader.tsx'
import { LogoMark } from '../brand/LogoMark.tsx'
import { LUCENA_2914 } from '../fare/lucena-2914.ts'
import { useI18n } from '../i18n/index.tsx'
import { formatBytes, type Lang } from '../i18n/format.ts'
import { remotePackSize } from './pack.ts'

// The parts of the Lucena pack, in the order a rider thinks of them (the files arrive in the manifest's order).
// A part is ticked once all its files have landed; the road names come with the roads.
const PARTS = [
  { files: ['map.pmtiles'], title: 'packMap', detail: 'packMapDetail' },
  { files: ['roads.bin', 'road-names.json'], title: 'packRoads', detail: 'packRoadsDetail' },
  { files: ['places.json'], title: 'packPlaces', detail: 'packPlacesDetail' },
  { files: ['fares.json'], title: 'packFares', detail: 'packFaresDetail' },
  { files: ['boundary.json'], title: 'packBoundary', detail: 'packBoundaryDetail' },
] as const
const FARE_SOURCE = { ordinance: LUCENA_2914.source.ordinance, year: LUCENA_2914.source.series }
// "1.2 of 2.9 MB": the part downloaded, in the total's own unit.
const downloaded = (done: number, total: number) => (total >= 1e6 ? (done / 1e6).toFixed(1) : String(Math.round(done / 1e3)))

export function LanguageStep({ onDone }: { onDone: () => void }) {
  const { t, lang, setLang } = useI18n()
  const choice = (l: Lang, label: string) => (
    <button
      type="button"
      onClick={() => setLang(l)}
      aria-pressed={lang === l}
      className={`rounded-2xl border-2 px-5 py-4 text-left text-lg font-semibold transition-colors ${lang === l ? 'border-blue bg-blue/8' : 'border-line bg-panel'}`}
    >
      {label}
    </button>
  )
  return (
    <Screen>
      <h1 className="font-display text-2xl font-semibold text-balance">{t('setupLangTitle')}</h1>
      <div className="flex flex-col gap-2.5">
        {choice('en', t('langEn'))}
        {choice('fil', t('langFil'))}
      </div>
      <p className="text-sm text-ink/65">{t('setupLangHint')}</p>
      <button type="button" onClick={() => { setLang(lang); onDone() }} className="rounded-full bg-blue py-3.5 font-semibold text-panel">
        {t('continue')}
      </button>
    </Screen>
  )
}

export function PackStep({ download, onDone }: { download: (onProgress: (p: number) => void, onFile: (name: string) => void) => Promise<unknown>; onDone: () => void }) {
  const { t } = useI18n()
  const [size, setSize] = useState<number | null>(null)
  const [state, setState] = useState<{ kind: 'offline' } | { kind: 'loading'; p: number } | { kind: 'done' } | { kind: 'error'; message: string }>(
    navigator.onLine ? { kind: 'loading', p: 0 } : { kind: 'offline' },
  )
  const [landed, setLanded] = useState<ReadonlySet<string>>(() => new Set())
  const [attempt, setAttempt] = useState(0)
  const start = useRef<HTMLButtonElement>(null)
  // Done: wait for the rider to tap Start (it was too quick to read), and put focus on it.
  useEffect(() => {
    if (state.kind === 'done') start.current?.focus()
  }, [state.kind])

  useEffect(() => {
    const back = () => setAttempt((a) => a + 1)
    addEventListener('online', back)
    return () => removeEventListener('online', back)
  }, [])

  useEffect(() => {
    if (!navigator.onLine) {
      setState({ kind: 'offline' })
      return
    }
    let live = true
    setState({ kind: 'loading', p: 0 })
    setLanded(new Set())
    void remotePackSize().then((s) => live && setSize(s))
    download(
      (p) => live && setState({ kind: 'loading', p }),
      (file) => live && setLanded((had) => new Set(had).add(file)),
    )
      .then(() => {
        if (!live) return
        setState({ kind: 'done' })
      })
      .catch((e: Error) => live && setState(navigator.onLine ? { kind: 'error', message: e.message } : { kind: 'offline' }))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt])

  const sizeText = size ? formatBytes(size) : '3 MB'
  const progressText = !size ? undefined : state.kind === 'loading' ? t('packProgress', { done: downloaded(size * state.p, size), total: sizeText }) : sizeText
  return (
    <Screen>
      <h1 className="font-display text-2xl font-semibold text-balance">{t('setupPackTitle')}</h1>
      <p className="text-[15px] text-ink/75">{t('setupPackBody', { size: sizeText })}</p>
      {/* role="list": Safari drops list semantics from unstyled lists. */}
      <ul role="list" aria-label={t('packContents')} className="flex flex-col gap-3">
        {PARTS.map((part) => {
          const done = state.kind === 'done' || part.files.every((f) => landed.has(f))
          return (
            <li key={part.title} className="flex items-start gap-3">
              <PartMark done={done} />
              <div className="min-w-0">
                <div className="leading-snug font-medium">{t(part.title)}</div>
                <div className="text-sm text-pretty text-ink/65">{t(part.detail, FARE_SOURCE)}</div>
              </div>
              <span className="sr-only">{t(done ? 'packPartDone' : 'packPartWaiting')}</span>
            </li>
          )
        })}
      </ul>
      {state.kind === 'offline' && <p className="rounded-2xl bg-gold/25 px-4 py-3 text-sm">{t('packNeedsConnection')}</p>}
      {(state.kind === 'loading' || state.kind === 'done') && (
        <ProgressRow
          busy={state.kind === 'loading'}
          progress={state.kind === 'done' ? 1 : state.p}
          title={state.kind === 'done' ? t('packReady') : t('downloadingPack')}
          detail={progressText}
        />
      )}
      {state.kind === 'done' && (
        <button ref={start} type="button" onClick={onDone} className="rounded-full bg-blue py-3.5 font-semibold text-panel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue">
          {t('setupStart')}
        </button>
      )}
      {state.kind === 'error' && (
        <>
          <p className="text-sm text-red">{t('packFailed', { error: state.message })}</p>
          <button type="button" onClick={() => setAttempt((a) => a + 1)} className="rounded-full bg-blue py-3.5 font-semibold text-panel">
            {t('retry')}
          </button>
        </>
      )}
    </Screen>
  )
}

// An empty ring until the part's file has landed and passed its check, then a filled check mark.
function PartMark({ done }: { done: boolean }) {
  return (
    <span
      aria-hidden
      className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 transition-colors duration-300 motion-reduce:transition-none ${done ? 'border-blue bg-blue text-bg' : 'border-ink/25'}`}
    >
      <svg viewBox="0 0 20 20" className={`h-3.5 w-3.5 transition-opacity duration-300 motion-reduce:transition-none ${done ? 'opacity-100' : 'opacity-0'}`} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 10.5l3.2 3.2L15 7" />
      </svg>
    </span>
  )
}

function Screen({ children }: { children: React.ReactNode }) {
  const { t } = useI18n()
  return (
    <div className="fixed inset-0 overflow-y-auto bg-bg text-ink">
      <div className="mx-auto flex min-h-full max-w-md flex-col justify-center gap-5 px-6 py-10">
        <div className="flex items-center gap-3">
          <LogoMark size={44} />
          <div>
            <div className="font-display text-xl leading-none font-bold tracking-[-0.5px]">{t('appName')}</div>
            <div className="text-sm text-ink/65">{t('tagline')}</div>
          </div>
        </div>
        {children}
      </div>
    </div>
  )
}
