// Settings: language (instant), the Lucena pack (version, size, date, update, delete), Report & feedback, About
// (with who built Sakto) and the disclaimer.
import { useId, useState } from 'react'
import { ProgressRow } from '../brand/Loader.tsx'
import { useI18n } from '../i18n/index.tsx'
import { formatBytes, formatDate, formatDateTime } from '../i18n/format.ts'
import { packBytes, type PackManifest } from '../pack/store.ts'
import { Copyright, DisclaimerList, FeedbackForm, MadeBy } from './About.tsx'
import { APP_VERSION, RELEASES } from './changelog.ts'
import { SourceSheet } from './FareCard.tsx'
import { Manual } from './Tour.tsx'
import { Segmented } from './ui.tsx'
import { WhatsNew } from './WhatsNew.tsx'

export function Settings({ manifest, onBack, onTour, update, remove }: {
  manifest: PackManifest | null
  onBack: () => void
  onTour: () => void
  update: (p: (f: number) => void) => Promise<'latest' | 'updated'>
  remove: () => Promise<void>
}) {
  const { t, lang, setLang } = useI18n()
  const [upd, setUpd] = useState<{ kind: 'idle' } | { kind: 'checking' } | { kind: 'loading'; p: number } | { kind: 'msg'; text: string; error?: boolean }>({ kind: 'idle' })
  const [source, setSource] = useState(false)
  const [news, setNews] = useState(false)
  const ids = { feedback: useId(), disclaimer: useId(), manual: useId() }
  // Under every report, in English for whoever reads it: which build and which Lucena map the phone has.
  const details = {
    'App version': `${APP_VERSION} (built ${formatDateTime(__APP_BUILT__, 'en')})`,
    'Lucena map': manifest ? `v${manifest.version}, ${formatDate(manifest.builtAt, 'en')}` : 'not downloaded',
    Language: lang,
  }

  const check = async () => {
    if (!navigator.onLine) return setUpd({ kind: 'msg', text: t('updateOffline'), error: true })
    setUpd({ kind: 'checking' })
    try {
      const r = await update((p) => setUpd({ kind: 'loading', p }))
      setUpd({ kind: 'msg', text: r === 'latest' ? t('upToDate') : t('packUpdated') })
    } catch (e) {
      setUpd({ kind: 'msg', text: t('packFailed', { error: (e as Error).message }), error: true })
    }
  }

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-bg text-ink">
      <div className="mx-auto flex max-w-lg flex-col gap-6 px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-10 lg:max-w-5xl lg:px-8">
        <div className="flex items-center gap-2">
          <button type="button" onClick={onBack} className="-ml-2 rounded-full px-3 py-2 font-medium text-blue">
            ← {t('back')}
          </button>
          <h1 className="font-display text-xl font-semibold">{t('settings')}</h1>
        </div>

        {/* One column on a phone; two on a wide screen, so the page doesn't sit in a narrow strip. */}
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-8">
          <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-2.5">
            <h2 className="text-sm font-semibold text-ink/70">{t('language')}</h2>
            <Segmented value={lang} onChange={setLang} options={[{ value: 'en', label: t('langEn') }, { value: 'fil', label: t('langFil') }]} />
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-sm font-semibold text-ink/70">{t('packSection')}</h2>
            <div className="rounded-2xl bg-panel p-4">
              <p className="text-[15px]">
                {manifest ? t('packInfo', { version: manifest.version, size: formatBytes(packBytes(manifest)), date: formatDate(manifest.builtAt, lang) }) : t('packNone')}
              </p>
              <div className="mt-3 flex gap-2">
                <button type="button" disabled={upd.kind === 'checking' || upd.kind === 'loading'} onClick={check} className="flex-1 rounded-full bg-blue py-2.5 text-sm font-semibold text-panel disabled:opacity-60">
                  {upd.kind === 'checking' ? t('checkingUpdate') : t('checkUpdate')}
                </button>
                <button type="button" onClick={async () => confirm(t('deleteConfirm')) && (await remove())} className="rounded-full bg-red/10 px-5 py-2.5 text-sm font-semibold text-red">
                  {t('deletePack')}
                </button>
              </div>
              {upd.kind === 'loading' && (
                <div className="mt-3">
                  <ProgressRow busy progress={upd.p} title={t('updatingPack')} />
                </div>
              )}
              {upd.kind === 'msg' && <p className={`mt-3 text-sm ${upd.error ? 'text-red' : 'text-ink/70'}`}>{upd.text}</p>}
            </div>
          </section>

          <section aria-labelledby={ids.manual} className="flex flex-col gap-2.5">
            <h2 id={ids.manual} className="text-sm font-semibold text-ink/70">
              {t('manualTitle')}
            </h2>
            <div className="rounded-2xl bg-panel p-4 text-[15px]">
              <Manual onTour={onTour} />
            </div>
          </section>

          <section className="flex flex-col gap-2.5">
            <h2 className="text-sm font-semibold text-ink/70">{t('about')}</h2>
            <div className="flex flex-col gap-3 rounded-2xl bg-panel p-4 text-[15px] leading-relaxed">
              <p>{t('aboutBody')}</p>
              <button type="button" onClick={() => setSource(true)} className="text-left font-medium text-blue">
                {t('sourceTitle')} →
              </button>
              <button type="button" onClick={() => setNews(true)} className="text-left font-medium text-blue">
                {t('whatsNew')} →
              </button>
              <MadeBy className="border-t border-line pt-3" />
              <p className="text-xs text-ink/65">{t('osmCredit')}</p>
              <p className="text-xs text-ink/65">{t('appVersion', { version: APP_VERSION, date: formatDateTime(__APP_BUILT__, lang) })}</p>
            </div>
          </section>
          </div>
          <div className="flex flex-col gap-6">
          <section aria-labelledby={ids.feedback} className="flex flex-col gap-2.5">
            <h2 id={ids.feedback} className="text-sm font-semibold text-ink/70">
              {t('feedbackTitle')}
            </h2>
            <div className="flex flex-col gap-4 rounded-2xl bg-panel p-4 text-[15px] leading-relaxed">
              <p>{t('feedbackBody')}</p>
              <FeedbackForm details={details} />
            </div>
          </section>

          <section aria-labelledby={ids.disclaimer} className="flex flex-col gap-2.5">
            <h2 id={ids.disclaimer} className="text-sm font-semibold text-ink/70">
              {t('disclaimerTitle')}
            </h2>
            <DisclaimerList className="rounded-2xl bg-panel py-4 pr-4 pl-9 text-sm leading-relaxed text-ink/80" />
          </section>
          </div>
        </div>

        <Copyright className="text-center text-xs text-ink/65" />
      </div>
      {source && <SourceSheet onClose={() => setSource(false)} />}
      {news && <WhatsNew releases={RELEASES} onClose={() => setNews(false)} />}
    </div>
  )
}
