// The main screen: the tilted 3D map of Lucena, the location switch, and the bottom sheet that goes from
// "Where to?" to the fare card. Trip mode (Start → End) measures the ride itself.
import gsap from 'gsap'
import { addProtocol, AttributionControl, LngLat, LngLatBounds, Map as MapLibre, Marker, setWorkerUrl, type GeoJSONSource, type MapGeoJSONFeature, type StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { Protocol } from 'pmtiles'
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ProgressRow } from '../brand/Loader.tsx'
import { fareFor } from '../fare/calculate.ts'
import { haversineM } from '../geo/distance.ts'
import { LUCENA_2914 } from '../fare/lucena-2914.ts'
import { useI18n } from '../i18n/index.tsx'
import { formatAway, formatPeso } from '../i18n/format.ts'
import { prefersReducedMotion } from '../lib/installed.ts'
import { currentTheme, onThemeChange, setTheme } from '../lib/theme.ts'
import { drawMarker, parseMarkerId } from '../map/poi-marker.ts'
import { followOffset } from '../map/frame.ts'
import { tagPoints } from '../map/route-tags.ts'
import { ALT_ROUTE_COLOR, lucenaStyle, ROUTE_COLOR, type Theme } from '../map/style.ts'
import type { LonLat, RouteOutcome, Router, WayToGo } from '../routing/router-client.ts'
import type { Place, PlaceSearch } from '../search/places.ts'
import { placeDetail, placeLabel, searchFrom } from '../search/result.ts'
import { PlanWatch } from '../trip/plan.ts'
import { TripTracker } from '../trip/track.ts'
import { FareCard, priceOf, useFareSwitches } from './FareCard.tsx'
import { gpsAfterError, SLOW_FIX_MS, useLocation, useWakeLock, type TripGps } from './location.ts'
import { PlaceIcon } from './PlaceIcon.tsx'
import { foldsAt, revealOf, stageAtReveal, stageStep, storedStage, storeStage, type Stage } from './sheet.ts'
import { storedTilt, storeTilt, viewFor } from '../map/tilt.ts'
import { GearIcon, IconButton, MoonIcon, SunIcon, SwapIcon, Switch, TiltIcon } from './ui.tsx'

let protocolAdded = false
const CENTRE: LonLat = [121.6172, 13.9318]
const SRC = 'sakto-route'
// During and after a planned trip, the planned route stays on the map as a dashed line under the road taken.
const PLAN = 'sakto-plan'
// The other roads the driver may take, grey under the chosen one; tapping one (or its fare tag) picks it.
const ALTS = 'sakto-alts'

type PointKind = 'gps' | 'map' | 'place'
interface Point {
  at: LonLat
  label: string
  kind: PointKind
}
// A trip follows a planned route; a meter has no destination and just measures the ride.
interface Plan {
  coords: LonLat[]
  distanceM: number
}
type Mode = { kind: 'plan' } | { kind: 'trip'; meter: boolean; plan?: Plan } | { kind: 'tripDone'; distanceM: number; plan?: Plan }

// line-gradient takes an expression: the whole line in one color, or drawn up to a fraction p of its length.
type Gradient = never // maplibre's typings want a style-spec expression; these are valid ones
const solid = (color: string) => ['interpolate', ['linear'], ['line-progress'], 0, color, 1, color] as unknown as Gradient
const partial = (color: string, p: number) => ['step', ['line-progress'], color, p, 'rgba(0,0,0,0)'] as unknown as Gradient

const emptyLine = { type: 'FeatureCollection' as const, features: [] }
const lineOf = (coords: LonLat[]) => ({
  type: 'FeatureCollection' as const,
  features: coords.length > 1 ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: coords } }] : [],
})

// The map's place markers: hovering one shows a pointer, tapping one picks it.
const MARKERS = 'pois'
// The route goes over every road and under every name and marker (the style draws all of those last), so it never
// hides what it passes.
const isName = (l: StyleSpecification['layers'][number]) => l.type === 'symbol'
// A tap within a fingertip of a place marker or its name picks that place.
const TAP_PX = 14

/** Keeps Sakto's own route source and layers when the base style is swapped (light ↔ dark). */
function keepOurs(prev: StyleSpecification | undefined, next: StyleSpecification): StyleSpecification {
  if (!prev) return next
  const ours = prev.layers.filter((l) => l.id.startsWith('sakto-'))
  const at = next.layers.findIndex(isName)
  const layers = at < 0 ? [...next.layers, ...ours] : [...next.layers.slice(0, at), ...ours, ...next.layers.slice(at)]
  const sources = Object.fromEntries(Object.entries(prev.sources).filter(([id]) => id.startsWith('sakto-')))
  return { ...next, sources: { ...next.sources, ...sources }, layers }
}

const pointOf = (f: MapGeoJSONFeature): LonLat | null => (f.geometry.type === 'Point' ? (f.geometry.coordinates as LonLat) : null)

const NO_WAYS: WayToGo[] = []

/** A fare tag on one of the roads the driver may take. Hidden from screen readers: the sheet's list of roads says the
 *  same and can be used from the keyboard. */
function fareTag(text: string, chosen: boolean, pick: () => void) {
  const el = document.createElement('div')
  el.textContent = text
  el.setAttribute('aria-hidden', 'true')
  el.className = `tabular cursor-pointer select-none rounded-full px-2.5 py-1 text-[13px] leading-4 font-semibold shadow-[0_2px_8px_rgb(0_0_0/0.25)] ${chosen ? 'bg-red text-panel' : 'bg-panel text-ink ring-1 ring-line'}`
  el.style.zIndex = chosen ? '2' : '1'
  // The map must not take the tap as a new destination.
  for (const type of ['mousedown', 'touchstart', 'pointerdown', 'dblclick']) el.addEventListener(type, (e) => e.stopPropagation())
  el.addEventListener('click', (e) => {
    e.stopPropagation()
    pick()
  })
  return el
}

function dot(color: string, size: number) {
  const el = document.createElement('div')
  el.style.cssText = `width:${size}px;height:${size}px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 2px 8px rgb(0 0 0/.35);cursor:grab`
  return el
}

export function MapScreen({ router, search, onSettings, onReady }: { router: Router; search: PlaceSearch | null; onSettings: () => void; onReady: () => void }) {
  const { t } = useI18n()
  const box = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibre | null>(null)
  const markers = useRef<{ start: Marker | null; end: Marker | null }>({ start: null, end: null })
  const theme = useRef<Theme>(currentTheme())
  const [dark, setDark] = useState(theme.current === 'dark')
  const [start, setStart] = useState<Point | null>(null)
  const [end, setEnd] = useState<Point | null>(null)
  const [outcome, setOutcome] = useState<RouteOutcome | null>(null)
  // The fare sheet's size: everything, the fare with From and To, or just the fare. Remembered on the phone.
  const [stage, setStageNow] = useState<Stage>(storedStage)
  const setStage = useCallback((s: Stage) => {
    setStageNow(s)
    storeStage(s)
  }, [])
  const [routeError, setRouteError] = useState<string | null>(null)
  const [slow, setSlow] = useState(false)
  const [mode, setMode] = useState<Mode>({ kind: 'plan' })
  const switches = useFareSwitches()
  // Which of the roads the driver may take the card prices and the map draws red: the usual one until another is picked.
  const [way, setWay] = useState(0)
  const ways = outcome?.kind === 'route' ? outcome.options : NO_WAYS
  const chosen = ways[way] ?? ways[0]
  const chooseWay = useRef((i: number) => void i)
  chooseWay.current = (i) => {
    if (!ways[i] || i === way) return
    setWay(i)
    setLine(ways[i].coords, false)
  }
  const loc = useLocation()
  // Flat and north-up unless the rider tilts it; remembered for next time.
  const [tilted, setTilted] = useState(storedTilt)
  const view = useRef(viewFor(tilted))
  const toggleTilt = () => {
    const next = !tilted
    setTilted(next)
    storeTilt(next)
    view.current = viewFor(next)
    mapRef.current?.easeTo({ ...view.current, duration: prefersReducedMotion() ? 0 : 700 })
  }
  const gpsAt = loc.state.kind === 'on' ? loc.state.at : null
  // Which field has its result list open: the swap button steps aside so it never covers a result.
  const [lists, setLists] = useState({ start: false, end: false })
  const onListChange = useCallback((which: 'start' | 'end', open: boolean) => setLists((s) => (s[which] === open ? s : { ...s, [which]: open })), [])
  const mapCenter = useCallback((): LonLat | null => {
    const c = mapRef.current?.getCenter()
    return c ? [c.lng, c.lat] : null
  }, [])
  const pointsRef = useRef({ start, end, mode })
  pointsRef.current = { start, end, mode }

  // ---- the map ----
  useEffect(() => {
    if (!protocolAdded) {
      setWorkerUrl(mapWorkerUrl)
      addProtocol('pmtiles', new Protocol().tile)
      protocolAdded = true
    }
    const base = `${location.origin}/packs/lucena`
    const map = new MapLibre({
      container: box.current!,
      style: lucenaStyle(base, theme.current),
      center: CENTRE,
      zoom: 14.6,
      ...view.current,
      maxPitch: 70,
      maxBounds: [
        [121.48, 13.7],
        [121.77, 14.05],
      ],
      attributionControl: false,
    })
    mapRef.current = map
    // OSM attribution sits top right, under the Settings button, where the sheet never covers it.
    map.addControl(new AttributionControl({ compact: true }), 'top-right')
    // Place markers are painted the first time a tile needs one, sharp at the screen's pixel density. This must be
    // the resolver, which MapLibre waits for: a 'styleimagemissing' handler runs too late, and the tile that asked
    // would draw those places as bare names.
    const ratio = Math.min(3, Math.max(2, Math.round(devicePixelRatio || 1)))
    map.setMissingStyleImageResolver((id) => {
      const m = parseMarkerId(id)
      if (m && !map.hasImage(id)) map.addImage(id, drawMarker(m.group, m.icon, m.theme, ratio), { pixelRatio: ratio })
    })
    map.on('mousemove', MARKERS, () => {
      if (pointsRef.current.mode.kind === 'plan') map.getCanvas().style.cursor = 'pointer'
    })
    map.on('mouseleave', MARKERS, () => {
      map.getCanvas().style.cursor = ''
    })
    map.on('mousemove', ALTS, () => {
      if (pointsRef.current.mode.kind === 'plan') map.getCanvas().style.cursor = 'pointer'
    })
    map.on('mouseleave', ALTS, () => {
      map.getCanvas().style.cursor = ''
    })
    map.on('load', () => {
      map.addSource(SRC, { type: 'geojson', data: emptyLine, lineMetrics: true })
      map.addSource(PLAN, { type: 'geojson', data: emptyLine })
      map.addSource(ALTS, { type: 'geojson', data: emptyLine })
      const under = map.getStyle().layers.find(isName)?.id
      const alt = ALT_ROUTE_COLOR[theme.current]
      map.addLayer({ id: 'sakto-alts-casing', type: 'line', source: ALTS, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': alt.edge, 'line-width': 8 } }, under)
      map.addLayer({ id: ALTS, type: 'line', source: ALTS, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': alt.line, 'line-width': 5 } }, under)
      map.addLayer(
        {
          id: PLAN,
          type: 'line',
          source: PLAN,
          layout: { 'line-join': 'round' },
          paint: { 'line-color': ROUTE_COLOR[theme.current], 'line-width': 4, 'line-opacity': 0.8, 'line-dasharray': [1.6, 1.4] },
        },
        under,
      )
      map.addLayer(
        {
          id: 'sakto-route-casing',
          type: 'line',
          source: SRC,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#ffffff', 'line-width': 9, 'line-opacity': 0.9 },
        },
        under,
      )
      map.addLayer(
        {
          id: 'sakto-route',
          type: 'line',
          source: SRC,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-width': 5, 'line-gradient': solid(ROUTE_COLOR[theme.current]) as never },
        },
        under,
      )
      onReady()
    })
    map.on('click', (e) => {
      const { start: s, end: en, mode: m } = pointsRef.current
      if (m.kind !== 'plan') return
      // Tapping a marked place (a Jollibee, a bank) or its name picks that place, the nearest one if several.
      const { x, y } = e.point
      const away = (at: LonLat) => {
        const q = map.project(at)
        return Math.hypot(q.x - x, q.y - y)
      }
      const hits = map.getLayer(MARKERS)
        ? map.queryRenderedFeatures([[x - TAP_PX, y - TAP_PX], [x + TAP_PX, y + TAP_PX]], { layers: [MARKERS] }).flatMap((f) => {
            const at = pointOf(f)
            const name = f.properties?.name
            return at && typeof name === 'string' ? [{ at, name, d: away(at) }] : []
          })
        : []
      const hit = hits.sort((a, b) => a.d - b.d)[0]
      // Otherwise, tapping another road the driver may take picks it.
      const alt = !hit && map.getLayer(ALTS) ? map.queryRenderedFeatures([[x - TAP_PX, y - TAP_PX], [x + TAP_PX, y + TAP_PX]], { layers: [ALTS] })[0] : undefined
      if (alt && typeof alt.properties?.i === 'number') {
        chooseWay.current(alt.properties.i)
        return
      }
      const p: Point = hit ? { at: hit.at, label: hit.name, kind: 'place' } : { at: [e.lngLat.lng, e.lngLat.lat], label: t('pinnedPoint'), kind: 'map' }
      if (!s) setStart(p)
      else if (!en) setEnd(p)
      else setEnd(p)
    })
    const stopTheme = onThemeChange((next) => {
      if (next === theme.current) return
      theme.current = next
      setDark(next === 'dark')
      map.setStyle(lucenaStyle(base, theme.current), { transformStyle: keepOurs })
      map.once('styledata', () => {
        if (map.getLayer('sakto-route')) map.setPaintProperty('sakto-route', 'line-gradient', solid(ROUTE_COLOR[theme.current]))
        if (map.getLayer(PLAN)) map.setPaintProperty(PLAN, 'line-color', ROUTE_COLOR[theme.current])
        if (map.getLayer(ALTS)) map.setPaintProperty(ALTS, 'line-color', ALT_ROUTE_COLOR[theme.current].line)
        if (map.getLayer('sakto-alts-casing')) map.setPaintProperty('sakto-alts-casing', 'line-color', ALT_ROUTE_COLOR[theme.current].edge)
      })
    })
    return () => {
      stopTheme()
      map.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const setLine = useCallback((coords: LonLat[], draw: boolean) => {
    const map = mapRef.current
    const src = map?.getSource(SRC) as GeoJSONSource | undefined
    if (!map || !src) return
    src.setData(lineOf(coords))
    const color = ROUTE_COLOR[theme.current]
    if (!draw || prefersReducedMotion() || coords.length < 2) {
      map.setPaintProperty('sakto-route', 'line-gradient', solid(color))
      return
    }
    const s = { p: 0.001 }
    gsap.to(s, {
      p: 1,
      duration: 0.9,
      ease: 'power2.inOut',
      onUpdate: () => map.setPaintProperty('sakto-route', 'line-gradient', s.p >= 1 ? solid(color) : partial(color, s.p)),
    })
  }, [])

  const fit = useCallback((coords: LonLat[]) => {
    const map = mapRef.current
    if (!map || coords.length < 2) return
    const { clientWidth: W, clientHeight: H } = map.getContainer()
    // Frame it in the map left above the sheet (and below the top bar), keeping at least 80 px of map.
    const covered = sheet.current ? H - sheet.current.getBoundingClientRect().top : 260
    const pad = { top: 96, bottom: Math.min(covered + 20, H - 96 - 80), left: 48, right: 48 }
    const first = map.cameraForBounds(
      coords.reduce((bb, c) => bb.extend(c), new LngLatBounds(coords[0], coords[0])),
      { padding: pad, bearing: view.current.bearing, maxZoom: 17 },
    )
    if (!first?.center || first.zoom === undefined) return
    // MapLibre frames bounds as if the map were flat; tilted, the near end of a route comes out bigger and lower, under
    // the sheet. So try the camera out (no frame is drawn in between), see where the route lands, and correct it.
    const was = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() }
    const box = { x: (pad.left + W - pad.right) / 2, y: (pad.top + H - pad.bottom) / 2, w: W - pad.left - pad.right, h: H - pad.top - pad.bottom }
    let center = LngLat.convert(first.center)
    let zoom = first.zoom
    for (let i = 0; i < 4; i++) {
      map.jumpTo({ center, zoom, ...view.current })
      const pts = coords.map((c) => map.project(c))
      const [x0, x1] = [Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x))]
      const [y0, y1] = [Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y))]
      const k = Math.min(box.w / Math.max(1, x1 - x0), box.h / Math.max(1, y1 - y0)) // how much bigger it may be drawn
      const mid = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }
      if (Math.abs(k - 1) < 0.02 && Math.hypot(mid.x - box.x, mid.y - box.y) < 3) break
      // The new centre: the point that, after zooming by k about it, puts the route's middle in the box's middle.
      center = map.unproject([mid.x - (box.x - W / 2) / k, mid.y - (box.y - H / 2) / k])
      zoom = Math.min(17, zoom + Math.log2(k))
      if (zoom === 17) break
    }
    map.jumpTo(was)
    map.easeTo({ center, zoom, ...view.current, duration: prefersReducedMotion() ? 0 : 1100, easing: gsap.parseEase('power3.inOut') as (t: number) => number })
  }, [])

  // ---- the planned route stays on the map, dashed, while a planned trip and its result are on screen ----
  useEffect(() => {
    const src = mapRef.current?.getSource(PLAN) as GeoJSONSource | undefined
    src?.setData(lineOf(mode.kind === 'plan' ? [] : (mode.plan?.coords ?? [])))
  }, [mode])

  // ---- the other roads the driver may take: grey lines, and a fare tag on every road where it runs apart ----
  const showWays = mode.kind === 'plan' && !slow && ways.length > 1
  const tagAt = useMemo(() => (ways.length > 1 ? tagPoints(ways.map((w) => w.coords)) : []), [ways])
  useEffect(() => {
    const map = mapRef.current
    const src = map?.getSource(ALTS) as GeoJSONSource | undefined
    if (!map || !src) return
    const shown = showWays ? ways : NO_WAYS
    src.setData({
      type: 'FeatureCollection',
      features: shown.flatMap((w, i) => (i === way ? [] : [{ type: 'Feature' as const, properties: { i }, geometry: { type: 'LineString' as const, coordinates: w.coords } }])),
    })
    const tags = shown.map((w, i) =>
      new Marker({ element: fareTag(formatPeso(priceOf(w.distanceM, switches)), i === way, () => chooseWay.current(i)) }).setLngLat(tagAt[i]).addTo(map),
    )
    return () => tags.forEach((m) => m.remove())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showWays, ways, way, tagAt, switches.trip, switches.discounted])

  // ---- markers follow the points; dragging one moves that point ----
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const place = (which: 'start' | 'end', p: Point | null) => {
      const m = markers.current[which]
      if (!p || mode.kind === 'trip') {
        m?.remove()
        markers.current[which] = null
        return
      }
      if (m) {
        m.setLngLat(p.at)
        return
      }
      const mk = new Marker({ element: dot(which === 'start' ? 'var(--blue)' : 'var(--red)', which === 'start' ? 18 : 22), draggable: mode.kind === 'plan' })
        .setLngLat(p.at)
        .addTo(map)
      mk.on('dragend', () => {
        const ll = mk.getLngLat()
        const np: Point = { at: [ll.lng, ll.lat], label: t('pinnedPoint'), kind: 'map' }
        if (which === 'start') setStart(np)
        else setEnd(np)
      })
      markers.current[which] = mk
    }
    place('start', start)
    place('end', end)
  }, [start, end, mode.kind, t])

  // ---- "Use my location" sets the start, unless the passenger picked one themselves ----
  useEffect(() => {
    if (loc.state.kind !== 'on') return
    const at = loc.state.at
    setStart((s) => (!s || s.kind === 'gps' ? (s && Math.hypot((s.at[0] - at[0]) * 108e3, (s.at[1] - at[1]) * 111e3) < 25 ? s : { at, label: t('myLocation'), kind: 'gps' }) : s))
  }, [loc.state, t])
  useEffect(() => {
    if (!loc.enabled) setStart((s) => (s?.kind === 'gps' ? null : s))
  }, [loc.enabled])

  // ---- route whenever both points are set ----
  useEffect(() => {
    if (mode.kind !== 'plan') return
    setRouteError(null)
    if (!start || !end) {
      setOutcome(null)
      setLine([], false)
      return
    }
    let live = true
    const slowTimer = setTimeout(() => live && setSlow(true), 300)
    router
      .route(start.at, end.at)
      .then((o) => {
        if (!live) return
        setOutcome(o)
        setWay(0)
        if (o.kind === 'route') {
          setLine(o.coords, true)
          // Frame the route once the fare card has rendered and the sheet has its final height.
          requestAnimationFrame(() => requestAnimationFrame(() => fit(o.options.flatMap((w) => w.coords))))
          markers.current.start?.setLngLat(o.pickup)
          markers.current.end?.setLngLat(o.dropoff)
        } else setLine([], false)
      })
      .catch((e: Error) => live && setRouteError(e.message))
      .finally(() => {
        clearTimeout(slowTimer)
        if (live) setSlow(false)
      })
    return () => {
      live = false
      clearTimeout(slowTimer)
    }
  }, [start, end, router, mode.kind, setLine, fit])

  // ---- the sheet's size ----
  // Only a priced route has sizes; "Where to?", a trip and its result always show in full.
  const sized = mode.kind === 'plan' && outcome?.kind === 'route' && !slow
  const fieldsFolded = sized && stage === 'small'
  // When the sheet changes size, frame the route again in the map it leaves showing.
  const framedStage = useRef(stage)
  useEffect(() => {
    if (framedStage.current === stage) return
    framedStage.current = stage
    if (!sized || outcome?.kind !== 'route') return
    const coords = outcome.options.flatMap((w) => w.coords)
    const timer = setTimeout(() => fit(coords), 320) // after the fold's 300 ms
    return () => clearTimeout(timer)
  }, [stage, sized, outcome, fit])

  // ---- the sheet rises in ----
  useLayoutEffect(() => {
    if (!prefersReducedMotion()) gsap.from(sheet.current, { yPercent: 110, duration: 0.6, ease: 'power3.out', delay: 0.15 })
  }, [])

  const clear = () => {
    setStart(loc.state.kind === 'on' ? { at: loc.state.at, label: t('myLocation'), kind: 'gps' } : null)
    setEnd(null)
    setOutcome(null)
    setLine([], false)
  }
  const pickPlace = (which: 'start' | 'end', p: Place) => {
    const pt: Point = { at: [p.lon, p.lat], label: placeLabel(p), kind: 'place' }
    if (which === 'start') setStart(pt)
    else setEnd(pt)
    sheet.current?.scrollTo({ top: 0 })
    mapRef.current?.easeTo({ center: pt.at, zoom: 15.5, ...view.current, duration: prefersReducedMotion() ? 0 : 900 })
  }
  const swap = () => {
    setStart(end)
    setEnd(start)
  }

  return (
    <div className="fixed inset-0 bg-bg font-sans text-ink">
      <div className="absolute inset-0">
        <div ref={box} className="h-full w-full" />
      </div>

      {mode.kind !== 'trip' && (
        <div className="absolute inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-10 flex items-start gap-2">
          <div data-tour="location" className="flex min-h-11 flex-1 flex-col justify-center rounded-[22px] bg-panel px-4 py-2 shadow-[0_6px_18px_rgb(0_0_0/0.14)]">
            <label className="flex items-center justify-between gap-3 text-sm font-medium">
              {t('useMyLocation')}
              <Switch on={loc.enabled} onChange={loc.setEnabled} label={t('useMyLocation')} />
            </label>
            {loc.state.kind === 'waiting' && <p className="text-xs text-ink/60">{t(loc.state.slow ? 'gpsSlow' : 'locationWaiting')}</p>}
            {loc.state.kind === 'denied' && <p className="text-xs text-red">{t('locationDenied')}</p>}
            {loc.state.kind === 'unavailable' && <p className="text-xs text-red">{t('locationUnavailable')}</p>}
          </div>
          {/* Temporary: lets the owner compare both looks without changing the phone's setting. */}
          <IconButton label={t(dark ? 'lightMode' : 'darkMode')} onClick={() => setTheme(dark ? 'light' : 'dark')}>
            {dark ? <SunIcon /> : <MoonIcon />}
          </IconButton>
          <IconButton label={t('settings')} onClick={onSettings} tour="settings">
            <GearIcon />
          </IconButton>
        </div>
      )}

      {/* Tilt: on the map's right edge, under the map credit, in every mode. */}
      <button
        type="button"
        data-tour="tilt"
        aria-pressed={tilted}
        aria-label={t('tiltMap')}
        title={t('tiltMap')}
        onClick={toggleTilt}
        className={`absolute top-[calc(max(0.75rem,env(safe-area-inset-top))+6rem)] right-3 z-10 grid h-11 w-11 place-items-center rounded-full shadow-[0_6px_18px_rgb(0_0_0/0.14)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue ${tilted ? 'bg-blue text-panel' : 'bg-panel text-ink'}`}
      >
        <TiltIcon />
      </button>

      <div
        ref={sheet}
        className={`absolute inset-x-0 bottom-0 z-10 mx-auto ${mode.kind === 'plan' && outcome?.kind === 'route' ? 'max-h-[60dvh]' : 'max-h-[72dvh]'} w-full max-w-lg overflow-y-auto rounded-t-[26px] bg-panel px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-4px_24px_rgb(0_0_0/0.14)] sm:bottom-3 sm:rounded-[26px]`}
      >
        <SheetHandle sheet={sheet} stage={stage} onStage={setStage} active={sized} />
        {mode.kind === 'trip' ? (
          <TripPanel meter={mode.meter} plan={mode.plan} router={router} onLine={(c) => setLine(c, false)} onFollow={(at) => mapRef.current?.easeTo({ center: at, duration: 600, offset: followOffset(sheet.current ? innerHeight - sheet.current.getBoundingClientRect().top : 0) })} onEnd={(d, path) => {
            const plan = mode.plan
            setMode({ kind: 'tripDone', distanceM: d, plan })
            setLine(path, false)
            requestAnimationFrame(() => requestAnimationFrame(() => fit([...path, ...(plan?.coords ?? [])])))
          }} />
        ) : mode.kind === 'tripDone' ? (
          <div className="flex flex-col gap-3">
            <h2 className="font-display text-base font-semibold">{t('tripResult')}</h2>
            {mode.distanceM < 50 && <p className="text-sm text-ink/70">{t('tripTooShort')}</p>}
            <FareCard distanceM={mode.distanceM} switches={switches} planned={mode.plan?.distanceM}>
              <p className="text-xs text-ink/60">{t('tripPathNote')}</p>
              <button type="button" onClick={() => { setMode({ kind: 'plan' }); clear() }} className="rounded-full bg-ink py-3 font-semibold text-bg">
                {t('tripDone')}
              </button>
            </FareCard>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {!(outcome?.kind === 'route') && <h2 className="font-display text-lg font-semibold">{t('whereTo')}</h2>}
            {/* At the smallest size From and To fold away, leaving just the fare. */}
            <div data-fold="fields" inert={fieldsFolded} className={`grid transition-[grid-template-rows,margin] duration-300 ease-out motion-reduce:transition-none ${fieldsFolded ? '-mb-3 grid-rows-[0fr]' : 'grid-rows-[1fr]'}`}>
            <div className={`min-h-0 ${fieldsFolded ? 'overflow-hidden' : ''}`}>
            <div data-tour="fields" className="relative flex flex-col gap-2">
              <SearchField which="start" tone="blue" label={t('from')} value={start} placeholder={t('fromPlaceholder')} search={search} onPick={(p) => pickPlace('start', p)} from={searchFrom('start', start?.at ?? null, gpsAt)} mapCenter={mapCenter} onListChange={onListChange} />
              <SearchField which="end" tone="red" label={t('to')} value={end} placeholder={t('toPlaceholder')} search={search} onPick={(p) => pickPlace('end', p)} from={searchFrom('end', start?.at ?? null, gpsAt)} mapCenter={mapCenter} onListChange={onListChange} />
              {start && end && !lists.start && !lists.end && (
                <button
                  type="button"
                  onClick={swap}
                  aria-label={t('swap')}
                  title={t('swap')}
                  className="absolute top-1/2 right-2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-panel text-ink/70 shadow-[0_1px_3px_rgb(0_0_0/0.12)] before:absolute before:-inset-1.5 before:content-['']"
                >
                  <SwapIcon />
                </button>
              )}
            </div>
            </div>
            </div>
            {!start && <p className="text-sm text-ink/65">{t('tapStart')}</p>}
            {start && !end && <p className="text-sm text-ink/65">{t('tapEnd')}</p>}
            {slow && <ProgressRow busy progress={null} title={t('findingRoute')} />}
            {routeError && <p className="text-sm text-red">{t('routeError', { error: routeError })}</p>}
            {outcome && outcome.kind !== 'route' && (
              <p className="rounded-2xl bg-red/10 px-3.5 py-2.5 text-sm text-ink">{t(outcome.kind === 'outside' ? 'outside' : outcome.kind === 'no-road' ? 'noRoad' : 'noRoute')}</p>
            )}
            {outcome?.kind === 'route' && !slow && (
              <FareCard distanceM={chosen.distanceM} switches={switches} ways={ways} way={way} onWay={(i) => chooseWay.current(i)} open={stage === 'full'} onOpen={(o) => setStage(o ? 'full' : 'less')}>
                <div className="flex gap-2">
                  <button type="button" onClick={clear} className="rounded-full bg-bg px-5 py-3 font-medium">
                    {t('clearTrip')}
                  </button>
                  <StartTripButton
                    onStart={() => {
                      // The ride draws itself as it goes; the planned route stays underneath, dashed, to compare.
                      setMode({ kind: 'trip', meter: false, plan: { coords: chosen.coords, distanceM: chosen.distanceM } })
                      setLine([], false)
                    }}
                  />
                </div>
              </FareCard>
            )}
            {!outcome && (
              <div data-tour="meter" className="flex flex-col gap-1.5 border-t border-line pt-3">
                <h3 className="text-sm font-semibold">{t('meterTitle')}</h3>
                <button type="button" onClick={() => setMode({ kind: 'trip', meter: true })} className="rounded-full border-2 border-blue py-2.5 font-semibold text-blue">
                  {t('startMeter')}
                </button>
                <p className="text-xs text-ink/60">{t('startMeterHint')}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function StartTripButton({ onStart }: { onStart: () => void }) {
  const { t } = useI18n()
  return (
    <button type="button" onClick={onStart} className="flex-1 rounded-full bg-red py-3 font-semibold text-panel shadow-sm">
      {t('startTrip')}
    </button>
  )
}

// Each field's color is its pin's: the ring while typing, the caret, and the result picked with the arrow keys.
const TONE = {
  blue: { dot: 'bg-blue', field: 'focus-within:ring-blue/70 caret-blue', pick: 'aria-selected:ring-blue/70' },
  red: { dot: 'bg-red', field: 'focus-within:ring-red/70 caret-red', pick: 'aria-selected:ring-red/70' },
}

function SearchField({ which, tone, label, value, placeholder, search, onPick, from, mapCenter, onListChange }: {
  which: 'start' | 'end'
  tone: keyof typeof TONE
  label: string
  value: Point | null
  placeholder: string
  search: PlaceSearch | null
  onPick: (p: Place) => void
  /** Where the rider is, or where the ride starts: nearer places rank first and show how far they are. */
  from: LonLat | null
  /** With nothing to measure from, rank by what's on screen. */
  mapCenter: () => LonLat | null
  onListChange: (which: 'start' | 'end', open: boolean) => void
}) {
  const { t, lang } = useI18n()
  const listId = useId()
  const wrap = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [active, setActive] = useState(-1)
  // Fixed when the field is opened, so the list never reorders under a finger as the GPS fix moves.
  const [origin, setOrigin] = useState<{ at: LonLat; measured: boolean } | null>(null)
  const open = editing && !dismissed && q.trim() !== '' && search !== null
  const results = useMemo(() => (open && search ? search.search(q, 6, origin?.at) : []), [open, search, q, origin])

  useEffect(() => onListChange(which, results.length > 0), [which, results.length, onListChange])
  useEffect(() => () => onListChange(which, false), [which, onListChange])
  // On a short screen the sheet scrolls: bring the field to its top so the results below it show.
  useEffect(() => {
    if (open) wrap.current?.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }, [open])

  const choose = (p: Place) => {
    onPick(p)
    setEditing(false)
    input.current?.blur()
  }

  return (
    <div ref={wrap} className="relative scroll-mt-1">
      <label className={`flex items-center gap-3 rounded-2xl bg-bg px-3.5 py-2.5 ring-inset focus-within:ring-2 ${TONE[tone].field}`}>
        <span className={`h-3 w-3 flex-none rounded-full ${TONE[tone].dot}`} aria-hidden />
        <span className="w-12 flex-none text-xs font-medium text-ink/65">{label}</span>
        <input
          ref={input}
          role="combobox"
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 && active < results.length ? `${listId}-${active}` : undefined}
          value={editing ? q : value ? (value.kind === 'map' ? t('pinnedPoint') : value.kind === 'gps' ? t('myLocation') : value.label) : ''}
          onChange={(e) => {
            setQ(e.target.value)
            setDismissed(false)
            setActive(-1)
          }}
          onFocus={() => {
            const centre = mapCenter()
            setOrigin(from ? { at: from, measured: true } : centre ? { at: centre, measured: false } : null)
            setQ('')
            setDismissed(false)
            setActive(-1)
            setEditing(true)
          }}
          onBlur={() =>
            setTimeout(() => {
              if (document.activeElement !== input.current) setEditing(false)
            }, 150)
          }
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Escape') {
              if (open) setDismissed(true)
              else input.current?.blur()
            } else if (results.length > 0 && e.key === 'ArrowDown') {
              e.preventDefault()
              setActive((a) => (a + 1) % results.length)
            } else if (results.length > 0 && e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((a) => (a <= 0 ? results.length : a) - 1)
            } else if (results.length > 0 && e.key === 'Enter') {
              // The keyboard's Search key takes the top result, or the one picked with the arrows.
              e.preventDefault()
              choose(results[Math.max(0, active)])
            }
          }}
          placeholder={placeholder}
          className="min-w-0 flex-1 bg-transparent pr-9 text-[15px] text-ellipsis outline-none placeholder:text-ink/65"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <ul id={listId} role="listbox" aria-label={label} hidden={results.length === 0} className="mt-1 rounded-2xl border border-line bg-panel p-1">
        {results.map((p, i) => (
          <li
            key={`${p.name}|${p.lon}|${p.lat}`}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => choose(p)}
            className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 ring-inset hover:bg-bg active:bg-bg aria-selected:bg-bg aria-selected:ring-2 ${TONE[tone].pick}`}
          >
            <PlaceIcon kind={p.kind} />
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 text-[15px] leading-5 font-medium">{p.name}</span>
              <span className="block truncate text-[13px] leading-[18px] text-ink/65">{placeDetail(p, lang)}</span>
            </span>
            {origin?.measured && <span className="flex-none text-xs text-ink/65 tabular-nums">{formatAway(haversineM(origin.at[0], origin.at[1], p.lon, p.lat))}</span>}
          </li>
        ))}
      </ul>
      <div role="status">
        {open && results.length === 0 && (
          <div className="mt-1 rounded-2xl border border-line bg-panel px-3.5 py-2.5">
            <p className="text-sm">{t('noResults', { q: q.trim() })}</p>
            <p className="text-[13px] text-ink/65">{t('noResultsHint')}</p>
          </div>
        )}
      </div>
    </div>
  )
}

function TripPanel({ meter, plan, router, onLine, onFollow, onEnd }: { meter: boolean; plan?: Plan; router: Router; onLine: (c: LonLat[]) => void; onFollow: (at: LonLat) => void; onEnd: (distanceM: number, path: LonLat[]) => void }) {
  const { t } = useI18n()
  const tracker = useRef(new TripTracker((a, b) => router.leg(a, b)))
  const watch = useRef(plan ? new PlanWatch(plan.coords) : null)
  const [offPlan, setOffPlan] = useState(false)
  const [distanceM, setDistanceM] = useState(0)
  const [gps, setGps] = useState<TripGps>('waiting')
  const [slowFix, setSlowFix] = useState(false)
  const wakeSupported = useWakeLock(true)

  useEffect(() => {
    if (gps !== 'waiting') return
    const id = setTimeout(() => setSlowFix(true), SLOW_FIX_MS)
    return () => clearTimeout(id)
  }, [gps])

  useEffect(() => {
    if (!('geolocation' in navigator)) {
      setGps('denied')
      return
    }
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const fix = { lon: pos.coords.longitude, lat: pos.coords.latitude, accuracy: pos.coords.accuracy, t: pos.timestamp }
        setGps(fix.accuracy > 35 ? 'weak' : 'ok')
        void tracker.current.add(fix).then((kept) => {
          if (!kept) return
          setDistanceM(tracker.current.distanceM)
          onLine(tracker.current.path)
          onFollow([fix.lon, fix.lat])
          if (watch.current?.add([fix.lon, fix.lat])) setOffPlan(true)
        })
      },
      (err) => setGps((g) => gpsAfterError(g, err.code)),
      // No timeout: the watch keeps looking for as long as it takes.
      { enableHighAccuracy: true, maximumAge: 0 },
    )
    return () => navigator.geolocation.clearWatch(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const fare = fareFor(LUCENA_2914, distanceM / 1000, { trip: 'regular', discounted: false })
  const planned = plan && fareFor(LUCENA_2914, plan.distanceM / 1000, { trip: 'regular', discounted: false })
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <span className="relative flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red opacity-60 motion-reduce:animate-none" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-red" />
        </span>
        <h2 className="font-display text-base font-semibold">{t(meter ? 'meterRunning' : 'tripTitle')}</h2>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="text-xs text-ink/60">{t('tripDistance')}</div>
          <div className="tabular font-display text-2xl font-bold">{(distanceM / 1000).toFixed(2)} km</div>
        </div>
        <div>
          <div className="text-xs text-ink/60">{t('tripFare')}</div>
          <div className="tabular font-display text-2xl font-bold">{formatPeso(fare.amount)}</div>
          {planned && <div className="tabular mt-0.5 text-xs text-ink/60">{t('tripPlanned', { fare: formatPeso(planned.amount) })}</div>}
        </div>
      </div>
      {offPlan && (
        <div aria-hidden className="rounded-2xl bg-gold/20 px-3.5 py-2.5 text-sm">
          <p className="font-semibold">{t('offPlanTitle')}</p>
          <p className="text-ink/75">{t('offPlanBody')}</p>
        </div>
      )}
      {/* Announced once when it appears; the box above is what sighted riders see. */}
      <p role="status" className="sr-only">
        {offPlan ? `${t('offPlanTitle')}. ${t('offPlanBody')}` : ''}
      </p>
      {gps === 'waiting' && <p className="text-sm text-ink/65">{t(slowFix ? 'gpsSlow' : 'tripWaitingGps')}</p>}
      {gps === 'unavailable' && <p className="text-sm text-red">{t('tripNoLocation')}</p>}
      {gps === 'weak' && <p className="text-sm text-red">{t('tripGpsWeak')}</p>}
      {gps === 'denied' && <p className="text-sm text-red">{t('tripNeedsLocation')}</p>}
      <p className="text-xs text-ink/60">{wakeSupported ? t('tripKeepOpen') : t('tripNoWakeLock')}</p>
      <button
        type="button"
        onClick={async () => {
          await tracker.current.add({ lon: 0, lat: 0, accuracy: Infinity, t: 0 }) // waits for legs still being measured
          onEnd(tracker.current.distanceM, tracker.current.path)
        }}
        className="rounded-full bg-ink py-4 text-lg font-semibold text-bg"
      >
        {t(meter ? 'stopMeter' : 'endTrip')}
      </button>
    </div>
  )
}

/**
 * The bar on top of the sheet. Dragging it opens and folds the sheet under the finger (From and To first, then the
 * details) and lets go at the nearest size; a flick carries on to the next. A tap steps down a size, and from the
 * smallest back to everything. The arrow keys step too. Before there's a route it's just the bar.
 */
type Folds = { sheet: HTMLElement; fields: HTMLElement; details: HTMLElement; fieldsH: number; detailsH: number; start: number; room: number }

function SheetHandle({ sheet, stage, onStage, active }: { sheet: React.RefObject<HTMLDivElement | null>; stage: Stage; onStage: (s: Stage) => void; active: boolean }) {
  const { t } = useI18n()
  const drag = useRef<{ y: number; lastY: number; lastT: number; v: number; folds: Folds | null } | null>(null)
  const dragged = useRef(false) // a drag ends in a click too; that click shouldn't also step
  const release = useRef(0)
  if (!active) return <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" />

  // The two folds, measured when a drag starts: how tall each is fully open, and how much the sheet shows now.
  // At its height limit the sheet scrolls; the part scrolled out of sight isn't counted, so the sheet answers the
  // finger from the first pixel instead of first folding what nobody can see.
  const grab = (): Folds | null => {
    const el = sheet.current
    const fields = el?.querySelector<HTMLElement>('[data-fold="fields"]')
    const details = el?.querySelector<HTMLElement>('[data-fold="details"]')
    if (!el || !fields || !details) return null
    clearTimeout(release.current)
    const fieldsH = (fields.firstElementChild as HTMLElement).scrollHeight
    const detailsH = (details.firstElementChild as HTMLElement).scrollHeight
    const shown = Math.min(fieldsH, fields.getBoundingClientRect().height) + Math.min(detailsH, details.getBoundingClientRect().height)
    for (const f of [fields, details]) {
      f.style.transition = 'none'
      ;(f.firstElementChild as HTMLElement).style.overflow = 'hidden'
    }
    el.style.transition = 'none'
    // Measured from where the content really ends: Chrome's scrollHeight also counts folded, clipped content.
    const css = getComputedStyle(el)
    const end = (el.lastElementChild as HTMLElement).getBoundingClientRect().bottom + parseFloat(css.paddingBottom)
    const hidden = el.scrollTop + Math.max(0, end - el.getBoundingClientRect().bottom)
    const limit = parseFloat(css.maxHeight)
    const room = Number.isFinite(limit) ? limit - (el.clientHeight + hidden - shown) : Infinity
    return { sheet: el, fields, details, fieldsH, detailsH, start: shown - Math.max(0, hidden), room }
  }
  // Open each fold to what `reveal` px of sheet shows; below the smallest size the sheet itself gives a little.
  const show = (f: Folds, reveal: number) => {
    const o = foldsAt(reveal, f.fieldsH, f.detailsH)
    f.fields.style.gridTemplateRows = `${o.fields}px`
    // Folded, From and To also take back the gap below them (the class's -mb-3).
    f.fields.style.marginBottom = `${f.fieldsH ? -12 * (1 - o.fields / f.fieldsH) : 0}px`
    f.details.style.gridTemplateRows = `${o.details}px`
    f.sheet.style.transform = reveal < 0 ? `translateY(${-reveal / 3}px)` : ''
  }
  // Ease to `stage`, then hand the folds back to their classes, which by then say the same thing.
  const settle = (f: Folds, stage: Stage) => {
    const ease = prefersReducedMotion() ? 'none' : '260ms cubic-bezier(0.2, 0.8, 0.2, 1)'
    for (const el of [f.fields, f.details]) el.style.transition = ease === 'none' ? 'none' : `grid-template-rows ${ease}, margin ${ease}`
    f.sheet.style.transition = ease === 'none' ? '' : `transform ${ease}`
    show(f, revealOf(stage, f.fieldsH, f.detailsH))
    release.current = window.setTimeout(() => {
      for (const el of [f.fields, f.details]) {
        el.style.transition = el.style.gridTemplateRows = el.style.marginBottom = ''
        ;(el.firstElementChild as HTMLElement).style.overflow = ''
      }
      f.sheet.style.transition = f.sheet.style.transform = ''
    }, ease === 'none' ? 0 : 300)
  }
  const next = stage === 'small' ? 'full' : stageStep(stage, 'smaller')
  const label = t(next === 'full' ? 'sheetFull' : next === 'less' ? 'sheetLess' : 'sheetSmall')

  return (
    <button
      type="button"
      data-tour="handle"
      aria-label={label}
      title={label}
      className="-mx-4 -mt-3 mb-1 flex h-8 w-[calc(100%+2rem)] cursor-grab touch-none items-center justify-center rounded-t-[26px] select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue active:cursor-grabbing"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        dragged.current = false
        drag.current = { y: e.clientY, lastY: e.clientY, lastT: e.timeStamp, v: 0, folds: null }
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d) return
        const dt = Math.max(1, e.timeStamp - d.lastT)
        d.v = (e.clientY - d.lastY) / dt
        d.lastY = e.clientY
        d.lastT = e.timeStamp
        if (!d.folds && Math.abs(e.clientY - d.y) > 6) d.folds = grab()
        if (d.folds) show(d.folds, d.folds.start - (e.clientY - d.y))
      }}
      onPointerUp={(e) => {
        const d = drag.current
        drag.current = null
        if (!d?.folds) return
        dragged.current = true
        const f = d.folds
        const to = stageAtReveal(f.start - (e.clientY - d.y), f.fieldsH, f.detailsH, d.v, f.room)
        settle(f, to)
        onStage(to)
      }}
      onPointerCancel={() => {
        const f = drag.current?.folds
        drag.current = null
        if (f) settle(f, stage)
      }}
      onClick={() => {
        if (dragged.current) {
          dragged.current = false
          return
        }
        onStage(next)
      }}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
        e.preventDefault()
        onStage(stageStep(stage, e.key === 'ArrowDown' ? 'smaller' : 'bigger'))
      }}
    >
      <span className="h-1 w-10 rounded-full bg-line" />
    </button>
  )
}
