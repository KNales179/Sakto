// /app: the splash over everything, first setup if needed, then the map. Settings slide over the map.
import { useEffect, useMemo, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { ProgressRow } from '../brand/Loader.tsx'
import { shouldShowSplash, Splash } from '../brand/Splash.tsx'
import { storedLang, useI18n } from '../i18n/index.tsx'
import { createRouter } from '../routing/router-client.ts'
import { buildSearch, type Place, type PlaceSearch } from '../search/places.ts'
import { MapScreen } from './MapScreen.tsx'
import { PACK_BASE, usePack } from './pack.ts'
import { Settings } from './Settings.tsx'
import { LanguageStep, PackStep } from './Setup.tsx'
import { Tour, WelcomeCard } from './Tour.tsx'
import { markTourSeen, tourSeen } from './tour.ts'
import { markVersionSeen, releasesOnOpen } from './changelog.ts'
import { WhatsNew } from './WhatsNew.tsx'

export default function AppRoot() {
  const { t } = useI18n()
  const pack = usePack()
  const [langChosen, setLangChosen] = useState(() => storedLang() !== null)
  const [splash, setSplash] = useState(shouldShowSplash)
  const [mapReady, setMapReady] = useState(false)
  const [settings, setSettings] = useState(false)
  const [packStep, setPackStep] = useState(false)
  const [search, setSearch] = useState<PlaceSearch | null>(null)
  const [bgUpdate, setBgUpdate] = useState<number | null>(null)
  // The tour is offered once, on the map, after the first setup; Settings can start it again.
  const [offerTour, setOfferTour] = useState(() => !tourSeen())
  const [touring, setTouring] = useState(false)
  // After an update, once: what changed since this phone last opened Sakto (a new rider gets the welcome instead).
  const [news, setNews] = useState(() => releasesOnOpen(undefined, tourSeen()))
  const endOffer = () => {
    markTourSeen()
    setOfferTour(false)
  }

  useEffect(() => {
    if (pack.status === 'missing') setPackStep(true)
  }, [pack.status])

  const ready = pack.status === 'ready' && !packStep
  const router = useMemo(() => (ready ? createRouter(PACK_BASE()) : null), [ready, pack.generation])
  useEffect(() => () => router?.close(), [router])

  useEffect(() => {
    if (!ready) return
    let live = true
    fetch(`${PACK_BASE()}/places.json`)
      .then((r) => r.json() as Promise<Place[]>)
      .then((p) => live && setSearch(buildSearch(p)))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [ready, pack.generation])

  // When online, check quietly for a newer Lucena map and swap it in once it's complete and verified.
  useEffect(() => {
    if (!ready || !navigator.onLine) return
    const timer = setTimeout(() => {
      pack
        .update((p) => setBgUpdate(p))
        .catch(() => {})
        .finally(() => setTimeout(() => setBgUpdate(null), 1200))
    }, 4000)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])

  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW()

  const splashReady = pack.status !== 'checking' && (!ready || !langChosen || mapReady)

  return (
    <>
      {pack.status === 'checking' ? (
        <div className="fixed inset-0 bg-bg" />
      ) : !langChosen ? (
        <LanguageStep onDone={() => setLangChosen(true)} />
      ) : packStep || pack.status === 'missing' ? (
        <PackStep download={pack.download} onDone={() => setPackStep(false)} />
      ) : (
        router && <MapScreen key={pack.generation} router={router} search={search} onSettings={() => setSettings(true)} onReady={() => setMapReady(true)} />
      )}

      {settings && ready && (
        <Settings
          manifest={pack.manifest}
          onBack={() => setSettings(false)}
          onTour={() => {
            setSettings(false)
            // Start once Settings is gone and the map screen is the one on top.
            requestAnimationFrame(() => setTouring(true))
          }}
          update={pack.update}
          remove={async () => {
            await pack.remove()
            setSettings(false)
          }}
        />
      )}

      {bgUpdate !== null && !settings && (
        <div className="fixed inset-x-3 top-[max(4.5rem,calc(env(safe-area-inset-top)+3.75rem))] z-20 mx-auto max-w-md">
          <ProgressRow busy={bgUpdate < 1} progress={bgUpdate} title={bgUpdate < 1 ? t('updatingPack') : t('packUpdated')} />
        </div>
      )}

      {needRefresh && !splash && (
        <div className="fixed inset-x-3 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-bg shadow-xl">
          <span className="flex-1 text-sm">{t('appUpdate')}</span>
          <button type="button" onClick={() => void updateServiceWorker(true)} className="rounded-full bg-bg px-4 py-1.5 text-sm font-semibold text-ink">
            {t('appUpdateApply')}
          </button>
        </div>
      )}

      {offerTour && ready && mapReady && !splash && !settings && !touring && (
        <WelcomeCard
          onSkip={endOffer}
          onTour={() => {
            endOffer()
            setTouring(true)
          }}
        />
      )}
      {touring && <Tour onClose={() => setTouring(false)} />}
      {news.length > 0 && !offerTour && ready && mapReady && !splash && !settings && !touring && (
        <WhatsNew
          releases={news}
          popup
          onClose={() => {
            markVersionSeen()
            setNews([])
          }}
        />
      )}

      {splash && <Splash ready={splashReady} onDone={() => setSplash(false)} />}
    </>
  )
}
