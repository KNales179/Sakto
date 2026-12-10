// The public page at / (browser only, never precached, never linked from the app). EN/FIL, same choice as the app.
import gsap from 'gsap'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Copyright, DisclaimerList, FeedbackForm, MadeBy } from '../app/About.tsx'
import { FareTable } from '../app/FareCard.tsx'
import { applyPose, REST_TILT } from '../brand/coin.ts'
import { LogoMark, type LogoParts } from '../brand/LogoMark.tsx'
import { LUCENA_2914 } from '../fare/lucena-2914.ts'
import { useI18n } from '../i18n/index.tsx'
import { formatDate, formatDateTime } from '../i18n/format.ts'
import { installMode, onInstallChange, promptInstall, type InstallMode } from '../lib/install.ts'
import { prefersReducedMotion } from '../lib/installed.ts'

const S = LUCENA_2914.source
const FEATURES = [1, 2, 3, 4, 5] as const
const FAQ = [1, 2, 3, 4, 5, 6, 7, 8] as const

/** The logo's idle loop from the splash: a light sweep, then a hop with one flip that lands exactly at rest. */
function HeroLogo() {
  const ref = useRef<LogoParts>(null)
  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const p = ref.current!
    const c = { a: REST_TILT }
    const tl = gsap.timeline({ repeat: -1, repeatDelay: 1.2, delay: 0.8 })
    tl.fromTo(p.shine, { x: -42, skewX: -24 }, { x: 42, skewX: -24, duration: 0.8, ease: 'power2.inOut' }, 0)
      .to(p.pos, { y: -15, duration: 0.35, ease: 'power2.out' }, 1.1)
      .to(p.pos, { y: 0, duration: 0.35, ease: 'power2.in' }, 1.45)
      .fromTo(c, { a: REST_TILT }, { a: REST_TILT + 360, duration: 0.7, ease: 'none', onUpdate: () => applyPose(p, c.a) }, 1.1)
      .to(p.pos, { y: -1.4, duration: 0.1, ease: 'power2.out' }, 1.8)
      .to(p.pos, { y: 0, duration: 0.1, ease: 'power2.in' }, 1.9)
    return () => void tl.kill()
  }, [])
  return <LogoMark ref={ref} size={168} />
}

function Reveal({ children, className = '' }: { children: ReactNode; className?: string }) {
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (prefersReducedMotion()) return
    const node = el.current!
    if (node.getBoundingClientRect().top < innerHeight || !('IntersectionObserver' in window)) return // already on screen: no hiding
    gsap.set(node, { opacity: 0, y: 24 })
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        gsap.to(node, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out' })
        io.disconnect()
      },
      { rootMargin: '0px 0px -10% 0px' },
    )
    io.observe(node)
    return () => io.disconnect()
  }, [])
  return (
    <div ref={el} className={className}>
      {children}
    </div>
  )
}

function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  const heading = useId()
  return (
    <section id={id} aria-labelledby={heading} className="mx-auto w-full max-w-3xl scroll-mt-20 px-6 py-12 sm:py-16 lg:max-w-6xl">
      {/* Wide screens: the heading in its own column, so the page fills the width while lines stay readable. */}
      <Reveal className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)] lg:gap-16">
        <h2 id={heading} className="mb-5 font-display text-2xl leading-tight font-semibold text-balance sm:text-3xl lg:sticky lg:top-24 lg:mb-0 lg:self-start">
          {title}
        </h2>
        <div className="flex min-w-0 flex-col gap-4 text-[17px] leading-relaxed text-ink/85">{children}</div>
      </Reveal>
    </section>
  )
}

export default function PublicPage() {
  const { t, lang, setLang } = useI18n()
  const [mode, setMode] = useState<InstallMode>(installMode)
  useEffect(() => onInstallChange(() => setMode(installMode())), [])
  useEffect(() => {
    document.title = `Sakto · ${t('tagline')}`
  }, [t])

  const install = async () => {
    if (mode === 'prompt') await promptInstall()
    else document.getElementById('install')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }
  const date = formatDate(S.checked, lang)
  const details = { 'App version': formatDateTime(__APP_BUILT__, 'en'), From: 'public page', Language: lang }

  return (
    <div className="min-h-full bg-bg text-ink">
      <header className="sticky top-0 z-10 border-b border-line/60 bg-bg/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
          <div className="flex items-center gap-2.5">
            <LogoMark size={30} />
            <span className="font-display text-lg font-bold tracking-[-0.5px]">{t('appName')}</span>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setLang(lang === 'en' ? 'fil' : 'en')} className="rounded-full px-3 py-1.5 text-sm font-medium text-ink/75 hover:bg-line/60">
              {lang === 'en' ? t('langFil') : t('langEn')}
            </button>
            <Link to="/app" className="rounded-full bg-blue px-4 py-2 text-sm font-semibold whitespace-nowrap text-panel" aria-label={t('openApp')}>
              {t('openAppShort')}
            </Link>
          </div>
        </div>
      </header>

      {/* 1. Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-6 pt-12 pb-10 sm:grid-cols-[1.3fr_1fr] sm:pt-20">
        <div className="flex flex-col gap-5">
          <p className="font-display text-sm font-semibold tracking-wide text-red uppercase">{t('tagline')}</p>
          <h1 className="font-display text-4xl leading-[1.08] font-bold tracking-[-1px] sm:text-5xl">{t('pubHeroTitle')}</h1>
          <p className="text-lg leading-relaxed text-ink/80">{t('pubHeroBody')}</p>
          <div className="flex flex-wrap gap-3">
            <Link to="/app" className="rounded-full bg-blue px-6 py-3.5 font-semibold text-panel shadow-sm">
              {t('openApp')}
            </Link>
            {mode !== 'none' && (
              <button type="button" onClick={install} className="rounded-full border-2 border-ink/15 px-6 py-3 font-semibold">
                {t('install')}
              </button>
            )}
          </div>
        </div>
        <div className="flex justify-center py-6" style={{ background: 'radial-gradient(60% 60% at 50% 50%, color-mix(in srgb, var(--blue) 10%, transparent), transparent 70%)' }}>
          <HeroLogo />
        </div>
      </section>

      {/* 2. How it works */}
      <Section title={t('pubHowTitle')}>
        <ol className="grid gap-3 sm:grid-cols-2">
          {(['pubHow1', 'pubHow2', 'pubHow3', 'pubHow4'] as const).map((k, i) => (
            <li key={k} className="flex gap-3 rounded-2xl bg-panel p-4">
              <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-gold font-display text-sm font-bold text-[#0c1b3d]">{i + 1}</span>
              <span className="text-[16px]">{t(k)}</span>
            </li>
          ))}
        </ol>
      </Section>

      {/* 3. What else it does */}
      <Section title={t('pubFeaturesTitle')}>
        <dl className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
          {FEATURES.map((n) => (
            <div key={n} className="border-t border-line pt-4">
              <dt className="font-display text-[17px] font-semibold">{t(`feat${n}Title`)}</dt>
              <dd className="mt-1.5 text-[16px] text-ink/80">{t(`feat${n}Body`)}</dd>
            </div>
          ))}
        </dl>
      </Section>

      {/* 4. How the fare is worked out */}
      <Section title={t('pubFareTitle')}>
        <p>{t('pubFareBody')}</p>
        <div>
          <p className="mb-2 font-semibold">{t('whichTitle')}</p>
          <dl className="grid gap-4 text-[16px] sm:grid-cols-2">
            <div>
              <dt className="font-semibold">{t('regular')}</dt>
              <dd className="text-ink/75">{t('regularDef')}</dd>
            </div>
            <div>
              <dt className="font-semibold">{t('special')}</dt>
              <dd className="text-ink/75">{t('specialDef')}</dd>
            </div>
          </dl>
        </div>
        <p>{t('pubRounding')}</p>
        <div className="rounded-2xl border-l-4 border-gold bg-panel p-4">
          <p className="mb-1 font-semibold">{t('pubExampleTitle')}</p>
          <p>{t('pubExample')}</p>
        </div>
        <div className="max-w-xl">
          <FareTable />
        </div>
      </Section>

      {/* 5. Where the fares come from */}
      <Section title={t('pubSourceTitle')}>
        <p>{t('pubSourceBody', { ordinance: S.ordinance, year: S.series, publisher: S.publisher, date })}</p>
        <p>
          <a href={S.url} target="_blank" rel="noreferrer" className="font-semibold text-blue underline underline-offset-2">
            {t('sourceLink')}
          </a>
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {(
            [
              ['penOvercharge', t('penOverchargeDetail')],
              ['penPassengers', '₱500'],
              ['penNoMatrix', '₱500'],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-panel p-4 text-[15px]">
              <p className="font-semibold">{t(k)}</p>
              <p className="text-ink/70">{v}</p>
            </div>
          ))}
        </div>
        <p className="text-[15px]">
          {t('hotline')}: {S.hotlines.join(' / ')}
        </p>
      </Section>

      {/* 6. Offline and privacy, 7. Coverage */}
      <Section title={t('pubOfflineTitle')}>
        <p>{t('pubOfflineBody')}</p>
      </Section>
      <Section title={t('pubCoverageTitle')}>
        <p>{t('pubCoverageBody')}</p>
      </Section>

      {/* 8. Install */}
      <Section id="install" title={t('pubInstallTitle')}>
        <p>{t('pubInstallBody')}</p>
        {mode === 'prompt' && (
          <div>
            <button type="button" onClick={install} className="rounded-full bg-blue px-6 py-3.5 font-semibold text-panel">
              {t('install')}
            </button>
          </div>
        )}
        <div className="rounded-2xl bg-panel p-4">
          <p className="mb-2 font-semibold">{t('pubInstallIos')}</p>
          <ol className="list-decimal space-y-1 pl-5 text-[16px]">
            <li>{t('pubIos1')}</li>
            <li>{t('pubIos2')}</li>
            <li>{t('pubIos3')}</li>
          </ol>
        </div>
        <p className="text-[15px] text-ink/70">{t('pubInstallOther')}</p>
      </Section>

      {/* 9. Questions */}
      <Section title={t('pubFaqTitle')}>
        <div className="flex flex-col gap-2">
          {FAQ.map((n) => (
            <details key={n} className="group rounded-2xl bg-panel px-4 py-3">
              <summary className="cursor-pointer list-none font-semibold marker:hidden">
                <span className="mr-2 inline-block text-blue transition-transform group-open:rotate-90">›</span>
                {t(`faq${n}q`)}
              </summary>
              <p className="mt-2 text-[16px] text-ink/80">{t(`faq${n}a`)}</p>
            </details>
          ))}
        </div>
      </Section>

      {/* 10. Report & feedback */}
      <Section id="feedback" title={t('feedbackTitle')}>
        <p>{t('feedbackBody')}</p>
        <div className="max-w-xl rounded-2xl bg-panel p-5">
          <FeedbackForm details={details} />
        </div>
      </Section>

      {/* 11. Disclaimer */}
      <Section title={t('disclaimerTitle')}>
        <DisclaimerList className="pl-5 text-[16px] text-ink/80" />
      </Section>

      {/* 12. Footer: who built it, the map credit */}
      <footer className="mt-6 border-t border-line/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2.5">
              <LogoMark size={26} />
              <span className="font-display text-base font-bold tracking-[-0.5px]">{t('appName')}</span>
            </div>
            <MadeBy className="text-[15px]" />
            <a href="#feedback" className="text-sm font-medium text-blue underline-offset-2 hover:underline">
              {t('feedbackTitle')}
            </a>
          </div>
          <p className="max-w-xs text-sm text-ink/65 sm:text-right">{t('osmCredit')}</p>
        </div>
        <Copyright className="border-t border-line/60 px-6 py-4 text-center text-xs text-ink/65" />
      </footer>
    </div>
  )
}
