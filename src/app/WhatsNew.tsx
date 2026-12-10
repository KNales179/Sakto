// "What's new": the release notes (changelog.ts). As a pop-up, once per phone after an update, with what this phone
// missed; from Settings, every update Sakto has had.
import { useI18n } from '../i18n/index.tsx'
import { formatDate } from '../i18n/format.ts'
import type { Release } from './changelog.ts'
import { Modal } from './ui.tsx'

export function WhatsNew({ releases, onClose, popup = false }: { releases: Release[]; onClose: () => void; popup?: boolean }) {
  const { t, lang } = useI18n()
  const title = popup ? `${t('whatsNew')} · v${releases[0].version}` : t('whatsNew')
  return (
    <Modal title={title} onClose={onClose} closeLabel={t('close')}>
      <div className="flex flex-col gap-6 text-[15px] leading-relaxed">
        {releases.map((r, i) => (
          <section key={r.version} className="flex flex-col gap-2.5">
            {(!popup || releases.length > 1) && (
              <p className="flex items-center gap-2 text-xs font-semibold text-ink/65">
                <span className="tabular rounded-full bg-blue/10 px-2 py-0.5 text-blue">v{r.version}</span>
                <span>{formatDate(r.date, lang)}</span>
                {i === 0 && <span>· {t('whatsNewLatest')}</span>}
              </p>
            )}
            <h3 className="font-display text-base font-semibold">{r.title[lang]}</h3>
            <ul className="flex flex-col gap-3">
              {r.highlights.map((h) => (
                <li key={h.title.en} className="flex gap-3">
                  <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 flex-none rounded-full bg-blue" />
                  <div className="min-w-0">
                    <p className="font-medium">{h.title[lang]}</p>
                    <p className="text-sm text-ink/70">{h.body[lang]}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {/* Pinned to the bottom of the sheet, so focusing it doesn't scroll the notes out of view. */}
        {popup && (
          <div className="sticky -bottom-[max(1.25rem,env(safe-area-inset-bottom))] -mx-5 -mb-[max(1.25rem,env(safe-area-inset-bottom))] bg-panel px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <button type="button" autoFocus onClick={onClose} className="w-full rounded-full bg-blue py-3 font-semibold text-panel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue">
              {t('whatsNewOk')}
            </button>
          </div>
        )}
      </div>
    </Modal>
  )
}
