// Release notes, the same way FiCo and Resolve keep them. The newest entry is the app's version: Settings and the
// public page show it, and the "What's new" card shows it once per phone after an update.
//
// Every update: add an entry at the top (and set package.json's "version" to match; a test checks). Patch (x.y.Z)
// for fixes and wording, minor (x.Y.0) for something new a rider would notice, major (X.0.0) for a big change such
// as a second city. Write it for riders, in both languages: what changed for them, not what changed in the code.
import type { Lang } from '../i18n/format.ts'

type Text = Record<Lang, string>

export interface Release {
  version: string
  /** YYYY-MM-DD */
  date: string
  title: Text
  highlights: { title: Text; body: Text }[]
}

export const RELEASES: Release[] = [
  {
    version: '1.3.1',
    date: '2026-12-13',
    title: { en: 'The fare card follows your finger', fil: 'Sumusunod na sa daliri mo ang fare card' },
    highlights: [
      {
        title: { en: 'Drag and see it change', fil: 'I-drag at makita agad' },
        body: {
          en: 'Dragging the bar on top of the fare card now grows or shrinks it as you drag: From and To and the details open and fold under your finger, then it settles on the nearest size when you let go. Before, it only moved and changed after you let go.',
          fil: 'Pag-drag mo ng bar sa taas ng fare card, lumalaki o lumiliit na ito habang nagda-drag ka: bumubukas at tumitiklop ang From, To, at details kasabay ng daliri mo, tapos lalapat ito sa pinakamalapit na laki pagbitaw mo. Dati, gumagalaw lang ito at nagbabago pagbitaw na.',
        },
      },
    ],
  },
  {
    version: '1.3.0',
    date: '2026-12-11',
    title: { en: 'Report a driver, and see what changed', fil: 'I-report ang driver, at makita ang mga bago' },
    highlights: [
      {
        title: { en: 'Report a driver to the TFRO', fil: 'I-report ang driver sa TFRO' },
        body: {
          en: "Overcharged, too many passengers, or no fare matrix posted? “Where this fare comes from” now tells you to report the driver to the TFRO, with the hotline. The list of drivers' penalties was taken out.",
          fil: 'Sobra ang singil, sobra ang pasahero, o walang nakapaskil na fare matrix? Sa “Saan galing ang pamasaheng ito,” makikita mo na puwede mong i-report ang driver sa TFRO, kasama ang hotline. Tinanggal na ang listahan ng multa ng driver.',
        },
      },
      {
        title: { en: "What's new", fil: 'Mga bago' },
        body: {
          en: "After an update, Sakto shows you what changed, once. Every update is listed in Settings under What's new, and the version number is there too.",
          fil: 'Pagkatapos ng update, ipapakita ng Sakto kung ano ang nagbago, isang beses lang. Nasa Settings ang lahat ng update, sa Mga bago, kasama ang version number.',
        },
      },
    ],
  },
  {
    version: '1.2.0',
    date: '2026-12-11',
    title: { en: 'A fare card you can drag', fil: 'Fare card na puwedeng i-drag' },
    highlights: [
      {
        title: { en: 'Three sizes', fil: 'Tatlong laki' },
        body: {
          en: 'Drag the bar on top of the fare card down to see less, down again for just the fare, and up to see everything. Sakto remembers the size you left it at.',
          fil: 'I-drag pababa ang bar sa taas ng fare card para paliitin, pababa ulit para pamasahe lang, at pataas para makita lahat. Tatandaan ng Sakto ang laki na iniwan mo.',
        },
      },
      {
        title: { en: 'Pinned points in Tagalog', fil: 'Pinned point sa Tagalog' },
        body: {
          en: 'A point you tap on the map is now labelled in the language you chose.',
          fil: 'Ang puntong pinindot mo sa map ay nasa wikang pinili mo na.',
        },
      },
    ],
  },
  {
    version: '1.1.0',
    date: '2026-12-11',
    title: { en: 'Easier to start', fil: 'Mas madaling simulan' },
    highlights: [
      {
        title: { en: 'Welcome and a short tour', fil: 'Welcome at maikling tour' },
        body: {
          en: 'The first time you open the map, a short tour shows where everything is. You can take it again from Settings, under How Sakto works.',
          fil: 'Sa unang bukas mo ng map, may maikling tour na magtuturo kung nasaan ang lahat. Puwede mo itong ulitin sa Settings.',
        },
      },
      {
        title: { en: 'Flat or tilted map', fil: 'Flat o naka-tilt na map' },
        body: {
          en: 'The map starts flat. Tap the tilt button for the 3D view; Sakto remembers your choice.',
          fil: 'Flat ang map sa simula. Pindutin ang tilt button para sa 3D view; tatandaan ng Sakto ang pinili mo.',
        },
      },
      {
        title: { en: 'Tagalog that sounds like us', fil: 'Tagalog na parang tayo lang nag-uusap' },
        body: {
          en: 'The Tagalog text was rewritten the way people in Lucena talk, in Taglish.',
          fil: 'Isinulat ulit ang Tagalog para parang usapan lang sa Lucena, Taglish.',
        },
      },
      {
        title: { en: 'Fewer surprises', fil: 'Mas malinaw' },
        body: {
          en: 'After the download, Sakto waits for you to tap Start. The fare details fold away when you want a cleaner card, and Settings and the website use the full width of a big screen.',
          fil: 'Pagkatapos ng download, hihintayin ng Sakto na pindutin mo ang Start. Puwedeng itago ang detalye ng pamasahe, at sakop na ng Settings at ng website ang buong lapad ng malaking screen.',
        },
      },
    ],
  },
  {
    version: '1.0.0',
    date: '2026-12-11',
    title: { en: 'Sakto is here', fil: 'Nandito na ang Sakto' },
    highlights: [
      {
        title: { en: 'Tricycle fares in Lucena, offline', fil: 'Pamasahe sa tricycle sa Lucena, kahit offline' },
        body: {
          en: 'Download Lucena once, then check the fare for any ride with no signal or load. Fares follow the city’s published fare table, with the discount for students, seniors and PWDs.',
          fil: 'I-download ang Lucena isang beses, tapos makikita mo na ang pamasahe kahit walang signal o load. Base sa nakapost na fare matrix ng lungsod, kasama ang discount ng student, senior at PWD.',
        },
      },
      {
        title: { en: 'From here to there', fil: 'Mula dito papunta doon' },
        body: {
          en: 'Search a place or tap the map. Sakto measures the ride along the roads tricycles use, and shows the other roads the driver may take.',
          fil: 'Mag-search ng lugar o pindutin ang map. Sinusukat ng Sakto ang biyahe sa mga daan ng tricycle, at ipinapakita ang ibang daan na puwedeng dumaan ang driver.',
        },
      },
      {
        title: { en: 'Trip and meter', fil: 'Trip at meter' },
        body: {
          en: 'Follow your ride on GPS, or start the meter when you have no set destination and pay for the distance it measures.',
          fil: 'Sundan ang biyahe mo sa GPS, o i-start ang meter kapag wala kang tiyak na pupuntahan at bayaran ang layong nasukat.',
        },
      },
    ],
  },
]

export const CURRENT_RELEASE = RELEASES[0]
export const APP_VERSION = CURRENT_RELEASE.version

const SEEN = 'sakto.seenVersion'

/** The version this phone last saw the notes for (null if it never saw any). */
export function seenVersion(storage: Storage | undefined = globalThis.localStorage): string | null {
  try {
    return storage?.getItem(SEEN) ?? null
  } catch {
    return APP_VERSION // can't remember it: don't show the notes on every open
  }
}

export function markVersionSeen(storage: Storage | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(SEEN, APP_VERSION)
  } catch {
    /* private mode */
  }
}

/**
 * Every release this phone hasn't seen, newest first, so updating twice between opens still shows both. A phone
 * that never saw any notes (Sakto from before release notes) gets just the current one, not the whole history.
 */
export function unseenReleases(storage: Storage | undefined = globalThis.localStorage): Release[] {
  const seen = seenVersion(storage)
  if (seen === APP_VERSION) return []
  const index = seen === null ? -1 : RELEASES.findIndex((r) => r.version === seen)
  return index === -1 ? [CURRENT_RELEASE] : RELEASES.slice(0, index)
}

/** What to show when the map opens. A brand-new rider gets the welcome card instead and starts on this version. */
export function releasesOnOpen(storage: Storage | undefined = globalThis.localStorage, welcomed: boolean): Release[] {
  if (!welcomed) {
    markVersionSeen(storage)
    return []
  }
  return unseenReleases(storage)
}
