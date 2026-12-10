// How a search result reads: what the place is and where, so two branches with one name can be told apart,
// and where search measures "nearest" from.
import type { Lang } from '../i18n/format.ts'
import { categoryLabel } from '../places/categories.ts'
import type { LonLat } from '../routing/router-client.ts'
import type { Place } from './places.ts'

// The branch or street, unless the name already says it ("Quezon Avenue Market" on Quezon Avenue).
const whereOf = (p: Pick<Place, 'name' | 'near'>) => (p.near && !p.name.toLowerCase().includes(p.near.toLowerCase()) ? p.near : undefined)

/** The line under a result's name: "Fast food · SM City Lucena". */
export function placeDetail(p: Pick<Place, 'name' | 'kind' | 'near'>, lang: Lang): string {
  const where = whereOf(p)
  return where ? `${categoryLabel(p.kind, lang)} · ${where}` : categoryLabel(p.kind, lang)
}

/** How a picked place reads in its From/To field: "Jollibee, SM City Lucena". */
export function placeLabel(p: Pick<Place, 'name' | 'near'>): string {
  const where = whereOf(p)
  return where ? `${p.name}, ${where}` : p.name
}

/** Where "nearest" is measured from: the destination from the start of the ride; the start from the rider. */
export function searchFrom(which: 'start' | 'end', start: LonLat | null, gps: LonLat | null): LonLat | null {
  return (which === 'end' ? start : null) ?? gps
}
