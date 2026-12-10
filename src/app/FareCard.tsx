// The fare, large, with the distance, the roads the driver may take, the breakdown, the Regular/Special switch, the
// discount and the source line.
import gsap from 'gsap'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { fareBreakdown } from '../fare/breakdown.ts'
import { LUCENA_2914 } from '../fare/lucena-2914.ts'
import type { TripKind } from '../fare/types.ts'
import { useI18n } from '../i18n/index.tsx'
import { formatDate, formatPeso } from '../i18n/format.ts'
import { prefersReducedMotion } from '../lib/installed.ts'
import type { WayToGo } from '../routing/router-client.ts'
import { Modal, Segmented, Switch } from './ui.tsx'

const TABLE = LUCENA_2914

/** Regular or special, discounted or not: held by the map screen, so the card, the roads list and the map's fare
 *  tags all price the same way, and a trip's result keeps what was set while planning it. */
export interface FareSwitches {
  trip: TripKind
  discounted: boolean
  setTrip(trip: TripKind): void
  setDiscounted(on: boolean): void
}

export function useFareSwitches(): FareSwitches {
  const [trip, setTrip] = useState<TripKind>('regular')
  const [discounted, setDiscounted] = useState(false)
  return { trip, discounted, setTrip, setDiscounted }
}

/** Whether the card shows its details (roads, switches, breakdown, source) or only the fare and the distance.
 *  Remembered on the phone, so a rider who folds them away keeps them folded. */
const DETAILS_KEY = 'sakto.fare-details'
export function detailsOpen(storage: Storage | undefined = globalThis.localStorage): boolean {
  try {
    return storage?.getItem(DETAILS_KEY) !== 'hidden'
  } catch {
    return true
  }
}
export function storeDetailsOpen(open: boolean, storage: Storage | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(DETAILS_KEY, open ? 'shown' : 'hidden')
  } catch {
    /* private mode */
  }
}

export const priceOf = (distanceM: number, s: Pick<FareSwitches, 'trip' | 'discounted'>) => fareBreakdown(TABLE, distanceM, s.trip, s.discounted).total

/**
 * `planned`: after a planned trip, the planned route's length in metres, to compare the fare with.
 * `ways`: the roads the driver may take (more than one), `way` the one this card prices, `onWay` to pick another.
 */
export function FareCard({ distanceM, switches, planned, ways, way = 0, onWay, children }: {
  distanceM: number
  switches: FareSwitches
  planned?: number
  ways?: WayToGo[]
  way?: number
  onWay?: (i: number) => void
  children?: ReactNode
}) {
  const { t, lang } = useI18n()
  const { trip, discounted, setTrip, setDiscounted } = switches
  const [sheet, setSheet] = useState<'source' | 'which' | null>(null)
  const b = fareBreakdown(TABLE, distanceM, trip, discounted)
  // The plan is priced with the same switches, so the difference is like for like.
  const p = planned === undefined ? null : fareBreakdown(TABLE, planned, trip, discounted)
  const diff = p ? Math.round((b.total - p.total) * 100) / 100 : 0
  const amount = useRef<HTMLSpanElement>(null)
  const shown = useRef({ v: 0 })
  const [open, setOpen] = useState(detailsOpen)
  const detailsId = useId()
  const toggle = () => {
    storeDetailsOpen(!open)
    setOpen(!open)
  }

  useEffect(() => {
    const el = amount.current!
    const draw = () => (el.textContent = formatPeso(Math.round(shown.current.v * 100) / 100))
    if (prefersReducedMotion()) {
      shown.current.v = b.total
      draw()
      return
    }
    const tw = gsap.to(shown.current, { v: b.total, duration: 0.7, ease: 'power3.out', onUpdate: draw, onComplete: draw })
    return () => void tw.kill()
  }, [b.total])

  return (
    <div className="flex flex-col gap-3">
      <div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="font-display text-[34px] leading-none font-bold tracking-tight text-ink">
            <span ref={amount} className="tabular">
              {formatPeso(b.total)}
            </span>
          </div>
          <div className="mt-1.5 text-sm text-ink/70">
            {trip === 'regular' ? t('perPassenger') : t('perTrip')} · {t('byRoad', { km: (distanceM / 1000).toFixed(2) })}
          </div>
        </div>
        <div className="flex flex-none flex-col items-end gap-2">
          <button
            type="button"
            data-tour="details"
            aria-expanded={open}
            aria-controls={detailsId}
            onClick={toggle}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-medium text-blue ring-1 ring-line hover:bg-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
          >
            {t(open ? 'hideDetails' : 'showDetails')}
            <svg aria-hidden viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform duration-300 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}>
              <path d="M4 6l4 4 4-4" />
            </svg>
          </button>
          <div className="rounded-full bg-gold/25 px-3 py-1 text-xs font-semibold whitespace-nowrap text-ink">{t('chargedAs', { km: b.chargedKm })}</div>
        </div>
      </div>

      {/* Folds to nothing, smoothly; folded details can't be reached by Tab or a screen reader. */}
      <div id={detailsId} inert={!open} className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
      <div className="min-h-0 overflow-hidden">
      <div className="flex flex-col gap-3 pt-3">

      {p && (
        <div className="rounded-2xl border border-line px-3.5 py-2.5 text-sm">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-ink/70">{t('plannedRoute', { km: (planned! / 1000).toFixed(2) })}</span>
            <span className="tabular font-medium">{formatPeso(p.total)}</span>
          </div>
          <p className="mt-0.5 font-medium">
            {diff > 0 ? t('morePlanned', { amount: formatPeso(diff) }) : diff < 0 ? t('lessPlanned', { amount: formatPeso(-diff) }) : t('samePlanned')}
          </p>
        </div>
      )}

      {ways && ways.length > 1 && onWay && <WaysList ways={ways} way={way} onWay={onWay} price={(m) => priceOf(m, switches)} />}

      <div className="flex items-center gap-2">
        <div className="flex-1">
          <Segmented<TripKind>
            value={trip}
            onChange={setTrip}
            options={[
              { value: 'regular', label: t('regular') },
              { value: 'special', label: t('special') },
            ]}
          />
        </div>
        <button type="button" onClick={() => setSheet('which')} className="px-1 text-sm font-medium text-blue underline-offset-2 hover:underline">
          {t('whichOne')}
        </button>
      </div>

      <label className="flex items-center justify-between gap-3 text-sm">
        <span>
          {t('discount')} <span className="text-ink/60">· {t('discountOff')}</span>
        </span>
        <Switch on={discounted} onChange={setDiscounted} label={t('discount')} />
      </label>

      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 rounded-2xl bg-bg px-3.5 py-2.5 text-sm">
        <dt className="text-ink/70">{t('breakdownBase')}</dt>
        <dd className="tabular text-right">{formatPeso(b.base)}</dd>
        {b.extraKm > 0 && (
          <>
            <dt className="text-ink/70">{t('breakdownPerKm', { n: b.extraKm, step: b.step })}</dt>
            <dd className="tabular text-right">{formatPeso(b.extraKm * b.step)}</dd>
          </>
        )}
        {b.discounted && (
          <>
            <dt className="text-ink/70">{t('breakdownDiscount')}</dt>
            <dd className="tabular text-right">−{formatPeso(Math.round((b.subtotal - b.total) * 100) / 100)}</dd>
          </>
        )}
      </dl>
      {b.beyondTable && <p className="text-xs text-red">{t('beyondTable')}</p>}

      <button type="button" onClick={() => setSheet('source')} className="text-left text-xs text-ink/60 underline-offset-2 hover:underline">
        {t('sourceLine', { ordinance: TABLE.source.ordinance, year: TABLE.source.series, date: formatDate(TABLE.source.checked, lang) })} · {t('roundingNote')}
      </button>
      </div>
      </div>
      </div>
      </div>

      {children}

      {sheet === 'which' && <WhichSheet onClose={() => setSheet(null)} />}
      {sheet === 'source' && <SourceSheet onClose={() => setSheet(null)} />}
    </div>
  )
}

/** The roads the driver may take, each with its length and fare: picking one prices the card and draws it red. */
function WaysList({ ways, way, onWay, price }: { ways: WayToGo[]; way: number; onWay: (i: number) => void; price: (distanceM: number) => number }) {
  const { t } = useI18n()
  const group = useId()
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-semibold">{t('waysTitle')}</legend>
      {ways.map((w, i) => {
        const on = i === way
        return (
          <label
            key={i}
            className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl px-3.5 py-2 ring-inset has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue ${on ? 'bg-bg ring-2 ring-red/70' : 'ring-1 ring-line hover:bg-bg'}`}
          >
            <input type="radio" name={group} checked={on} onChange={() => onWay(i)} className="sr-only" />
            <span aria-hidden className={`grid h-5 w-5 flex-none place-items-center rounded-full border-2 ${on ? 'border-red' : 'border-ink/35'}`}>
              {on && <span className="h-2.5 w-2.5 rounded-full bg-red" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] leading-5 font-medium text-pretty">{w.via ? t('wayVia', { road: w.via }) : t('wayN', { n: i + 1 })}</span>
              <span className="tabular block text-[13px] leading-[18px] text-ink/65">
                {(w.distanceM / 1000).toFixed(2)} km{i === 0 ? ` · ${t('wayUsual')}` : ''}
              </span>
            </span>
            <span className="tabular flex-none font-semibold">{formatPeso(price(w.distanceM))}</span>
          </label>
        )
      })}
    </fieldset>
  )
}

export function WhichSheet({ onClose }: { onClose: () => void }) {
  const { t } = useI18n()
  return (
    <Modal title={t('whichTitle')} onClose={onClose} closeLabel={t('close')}>
      <div className="flex flex-col gap-3 text-[15px] leading-relaxed">
        <p>
          <b className="text-blue">{t('regular')}</b> ({t('perPassenger')}). {t('regularDef')}
        </p>
        <p>
          <b className="text-red">{t('special')}</b> ({t('perTrip')}). {t('specialDef')}
        </p>
      </div>
    </Modal>
  )
}

export function SourceSheet({ onClose }: { onClose: () => void }) {
  const { t, lang } = useI18n()
  const s = TABLE.source
  return (
    <Modal title={t('sourceTitle')} onClose={onClose} closeLabel={t('close')}>
      <div className="flex flex-col gap-4 text-[15px] leading-relaxed">
        <div>
          <p className="font-semibold">
            {s.ordinance}, Series of {s.series}
          </p>
          <p className="text-ink/70">{t('sourcePublisher', { publisher: s.publisher })}</p>
          <p className="text-ink/70">{t('sourceChecked', { date: formatDate(s.checked, lang) })}</p>
          <a href={s.url} target="_blank" rel="noreferrer" className="font-medium text-blue underline underline-offset-2">
            {t('sourceLink')}
          </a>
        </div>
        <p className="text-sm">{t('roundingNote')}</p>
        <FareTable />
        <div>
          <h3 className="mb-1 font-semibold">{t('penalties')}</h3>
          <dl className="text-sm">
            <dt className="font-medium">{t('penOvercharge')}</dt>
            <dd className="mb-1.5 text-ink/70">{t('penOverchargeDetail')}</dd>
            <dt className="font-medium">{t('penPassengers')}</dt>
            <dd className="mb-1.5 text-ink/70">₱500</dd>
            <dt className="font-medium">{t('penNoMatrix')}</dt>
            <dd className="text-ink/70">₱500</dd>
          </dl>
        </div>
        <p className="text-sm">
          {t('hotline')}:{' '}
          {s.hotlines.map((h, i) => (
            <span key={h}>
              {i > 0 && ' / '}
              <a href={`tel:${h.replace(/\s/g, '')}`} className="font-medium text-blue">
                {h}
              </a>
            </span>
          ))}
        </p>
        <p className="text-xs text-ink/60">{t('notAffiliated')}</p>
      </div>
    </Modal>
  )
}

export function FareTable() {
  const { t } = useI18n()
  return (
    <div>
      <h3 className="mb-1 font-semibold">{t('fareTable')}</h3>
      <div className="overflow-hidden rounded-xl border border-line">
        <table className="tabular w-full text-right text-sm">
          <thead className="bg-bg text-xs text-ink/70">
            <tr>
              <th className="px-2 py-1.5 text-left">{t('fareTableKm')}</th>
              <th className="px-2 py-1.5">{t('regular')}</th>
              <th className="px-2 py-1.5">{t('discounted')}</th>
              <th className="px-2 py-1.5">{t('special')}</th>
              <th className="px-2 py-1.5">{t('discounted')}</th>
            </tr>
          </thead>
          <tbody>
            {TABLE.rows.map((r) => (
              <tr key={r.km} className="border-t border-line/70">
                <td className="px-2 py-1 text-left">{r.km === 2 ? '≤ 2' : r.km}</td>
                <td className="px-2 py-1">{r.regular.toFixed(2)}</td>
                <td className="px-2 py-1 text-ink/70">{r.regularDiscounted.toFixed(2)}</td>
                <td className="px-2 py-1">{r.special.toFixed(2)}</td>
                <td className="px-2 py-1 text-ink/70">{r.specialDiscounted.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
