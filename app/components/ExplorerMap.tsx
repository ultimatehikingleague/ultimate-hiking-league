import { home, useTabValue } from './explorer-state'
import { useId, useEffect, useMemo, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import MapLabels, { project } from './MapLabels'
import MapPreviews, { type PreviewProps } from './MapPreviews'
import shapes from '../events/europe.json'
import type { EventCardItem } from './EventCard'

const countries = shapes as unknown as Record<string, [string, number[]]>
function LightGradient({ id }: { id: string }) {
  return (
    <radialGradient id={id}>
      <stop stopColor="#ffffed" />
      <stop offset=".09" stopColor="#fff5c3" />
      <stop offset=".21" stopColor="#ffcf70" stopOpacity=".93" />
      <stop offset=".44" stopColor="#ffa934" stopOpacity=".35" />
      <stop offset="1" stopColor="#ffac46" stopOpacity="0" />
    </radialGradient>
  )
}
function Beacon({ id }: { id: string }) {
  return (
    <g pointerEvents="none">
      <circle r="23" fill={`url(#${id})`} />
      <path d="M-17 0 -1 -1 0 -20 1 -1 17 0 1 1 0 20 -1 1Z" fill="#ffefb5" opacity=".8" />
      <circle r="3" fill="#fffef0" />
    </g>
  )
}
export function LocationBadge({ event }: { event: EventCardItem }) {
  const id = useId()
  const shape = countries[event.countryCode]
  if (!shape) return null
  const [path, [x, y, w, h]] = shape
  const size = Math.max(w, h)
  const [cx, cy] = event.point ? project(event.point) : [0, 0]
  return (
    <svg
      aria-hidden
      className="float-right ml-2 size-[104px] overflow-visible drop-shadow-[0_1px_3px_#030c18]"
      viewBox={[x - size * 0.16, y - size * 0.16, w + size * 0.32, h + size * 0.32].join(' ')}
    >
      <defs>
        <LightGradient id={id} />
      </defs>
      <path
        d={path}
        fill="#112939"
        fillOpacity=".42"
        stroke="#f9da9b"
        strokeWidth="1.05"
        vectorEffect="non-scaling-stroke"
      />
      {event.point && (
        <g transform={`translate(${cx} ${cy}) scale(${size / 105})`}>
          <Beacon id={id} />
        </g>
      )}
    </svg>
  )
}

// The initial viewport is fixed to Europe, independent of the transcontinental paths.
// Approximate the eastern edge along the Urals in the same projection as the map.
const europeanRussia = [
  [80, 65],
  [68, 65],
  [61, 59],
  [55, 59],
  [51, 58],
  [48, 52],
  [43, 48],
  [38, 48],
].map(project)

type Cluster = { x: number; y: number; items: EventCardItem[] }
export default function ExplorerMap({
  events,
  heart,
  initialDetails,
  available,
  selected,
  choose,
}: PreviewProps & {
  events: EventCardItem[]
  available: string[]
  selected: string
  choose: (code: string) => void
}) {
  const t = useTranslations('eventCalendar'),
    locale = useLocale()
  const id = useId()
  const names = new Intl.DisplayNames([locale], { type: 'region' })
  const [view, setView] = useTabValue('map', home)
  const [limit, setLimit] = useTabValue('previewLimit', 12)
  const [preview, savePreview] = useTabValue<number | null>('preview', null)
  function setPreview(group: Cluster | null) {
    savePreview(group?.items[0].id ?? null)
  }
  const drag = useRef<{ x: number; y: number; scale: number; start: typeof home; moved: boolean } | null>(
    null,
  )
  const { x, y, z } = view
  const svg = useRef<SVGSVGElement>(null)
  const [box, setBox] = useState([1000, 620])
  const mobile = box[0] < 600
  useEffect(() => {
    const el = svg.current!
    const resize = new ResizeObserver(() => setBox([el.clientWidth, el.clientHeight]))
    resize.observe(el)
    return () => resize.disconnect()
  }, [])
  const radius = mobile ? 39 : 21
  const { groups, lights } = useMemo(() => {
    const clusters: Cluster[] = []
    const locations = new Map<string, Cluster>()
    for (const e of events) {
      if (!e.point) continue
      const [a, b] = project(e.point)
      const group = clusters.find((g) => Math.hypot(g.x - a, g.y - b) * z < radius * 2.35)
      const cluster = group ?? { x: a, y: b, items: [] as EventCardItem[] }
      if (!group) clusters.push(cluster)
      cluster.items.push(e)
      locations.set(a.toFixed(2) + ' ' + b.toFixed(2), cluster)
    }
    return { groups: clusters, lights: [...locations] }
  }, [events, z, radius])
  const width = 864
  function zoom(factor: number, a = x, b = y) {
    setView({ x: a, y: b, z: Math.max(0.5, Math.min(64, z * factor)) })
    setPreview(null)
  }
  const active = preview === null ? null : groups.find((group) => group.items.some((e) => e.id === preview))
  const shown = Math.min(limit, active?.items.length ?? 0)
  return (
    <section
      data-explorer-id="map"
      className="relative mb-5 overflow-hidden rounded-3xl border border-white/10 bg-[#020a15]"
      style={{
        background: 'radial-gradient(ellipse at 47% 47%,#104361 0%,#06233b 36%,#031425 63%,#010811 100%)',
      }}
    >
      <svg
        ref={svg}
        className="block h-[360px] w-full touch-none cursor-grab active:cursor-grabbing sm:h-[620px]"
        viewBox={`${x - width / 2 / z} ${y - 335 / z} ${width / z} ${670 / z}`}
        onPointerDown={(e) => {
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            start: view,
            scale: e.currentTarget.getScreenCTM()?.a || 1,
            moved: false,
          }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d || !e.buttons) return
          const dx = e.clientX - d.x,
            dy = e.clientY - d.y
          if (Math.hypot(dx, dy) < 5 && !d.moved) return
          d.moved = true
          e.currentTarget.setPointerCapture(e.pointerId)
          setView({ ...d.start, x: d.start.x - dx / d.scale, y: d.start.y - dy / d.scale })
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) setPreview(null)
        }}
      >
        <defs>
          <LightGradient id={id} />
          <linearGradient id={id + 'sea'} gradientUnits="userSpaceOnUse" x1="180" y1="110" x2="880" y2="530">
            <stop stopColor="#122f49" />
            <stop offset=".45" stopColor="#103655" />
            <stop offset=".8" stopColor="#0a213a" />
            <stop offset="1" stopColor="#061528" />
          </linearGradient>
          <pattern id={id + 'dust'} width="71" height="67" patternUnits="userSpaceOnUse">
            {Array.from({ length: 117 }, (_, i) => (
              <circle
                key={i}
                cx={35 + 35 * Math.sin(i * 425.76)}
                cy={(i * 35.627) % 67}
                r={i % 9 === 0 ? 0.73 : 0.38}
                fill={i % 5 ? '#8ccfe9' : '#f9d49b'}
                opacity={0.08 + (i % 6) * 0.045}
              />
            ))}
          </pattern>
          <linearGradient id={id + 'fade'} gradientUnits="userSpaceOnUse" x1="620" y1="70" x2="787" y2="-12">
            <stop stopColor="white" />
            <stop offset="1" stopColor="black" />
          </linearGradient>
          <mask id={id + 'east'} maskUnits="userSpaceOnUse" x="0" y="-300" width="1300" height="1200">
            <rect x="0" y="-300" width="1300" height="1200" fill={`url(#${id}fade)`} />
          </mask>
          <clipPath id={id + 'urals'}>
            <polygon
              points={['0,-280', '500,-280', ...europeanRussia.map((p) => p.join(',')), '0,800'].join(' ')}
            />
          </clipPath>
          <g id={id + 'outline'}>
            {Object.entries(countries)
              .filter(([c]) => !['MA', 'TN', 'DZ'].includes(c))
              .map(([c, [d]]) => (
                <path
                  mask={c === 'RU' ? `url(#${id}east)` : undefined}
                  clipPath={c === 'RU' ? `url(#${id}urals)` : undefined}
                  key={c}
                  d={d}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
          </g>
        </defs>
        <g pointerEvents="none" fill="none" stroke="#69c7df" opacity=".09" strokeWidth=".7">
          {Array.from({ length: 14 }, (_, i) => (
            <circle key={i} cx="500" cy="-280" r={225 + 75 * i} />
          ))}
          {Array.from({ length: 17 }, (_, i) => (
            <path key={i} d="M500 -280v1300" transform={`rotate(${(i - 8) * 7.9} 500 -280)`} />
          ))}
        </g>
        <use
          href={'#' + id + 'outline'}
          fill={'url(#' + id + 'sea)'}
          stroke="#ffc169"
          strokeWidth="4"
          strokeOpacity=".16"
          pointerEvents="none"
          style={{ filter: z > 4 ? 'none' : 'drop-shadow(0 0 6px #279dce)' }}
        />
        {Object.entries(countries)
          .filter(([code]) => !['MA', 'TN', 'DZ'].includes(code))
          .map(([code, [path]]) => (
            <path
              key={code}
              data-country={code}
              mask={code === 'RU' ? `url(#${id}east)` : undefined}
              clipPath={code === 'RU' ? `url(#${id}urals)` : undefined}
              d={path}
              stroke="#ecc07c"
              strokeOpacity=".84"
              strokeWidth=".7"
              vectorEffect="non-scaling-stroke"
              fill={'url(#' + id + 'dust)'}
              className={
                available.includes(code)
                  ? 'cursor-pointer hover:stroke-amber-100 hover:stroke-2'
                  : 'cursor-grab'
              }
              onClick={() => {
                if (available.includes(code) && !drag.current?.moved) {
                  choose(selected === code ? '' : code)
                  setPreview(null)
                }
              }}
            >
              <title>{/^[A-Z]{2}$/.test(code) ? names.of(code) : code}</title>
            </path>
          ))}
        {countries[selected] && (
          <path
            clipPath={selected === 'RU' ? `url(#${id}urals)` : undefined}
            d={countries[selected][0]}
            fill="none"
            stroke="#ffe8aa"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            pointerEvents="none"
            style={{ filter: 'drop-shadow(0 0 3px #ffae33) drop-shadow(0 0 6px #ffc14d)' }}
          />
        )}
        <g className="cursor-pointer">
          {lights.map(([point, cluster]) => (
            <circle
              key={point}
              transform={`translate(${point})`}
              r={(mobile ? 4.2 : 3.1) / z}
              onClick={() => {
                if (!drag.current?.moved) {
                  setLimit(12)
                  setPreview(cluster)
                }
              }}
              fill={`url(#${id})`}
            />
          ))}
        </g>
        <MapLabels view={view} events={events} groups={groups} box={box} />
        {groups.map((g) => (
          <g
            key={g.items[0].id}
            transform={`translate(${g.x} ${g.y}) scale(${radius / 21 / z})`}
            className="cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-amber-100"
            role="button"
            tabIndex={0}
            aria-label={g.items[0].city + ' · ' + g.items.length}
            onClick={() => {
              if (!drag.current?.moved) {
                setLimit(12)
                setPreview(g)
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                setLimit(12)
                setPreview(g)
              }
            }}
          >
            <title>{t('eventCount', { count: g.items.length })}</title>
            <circle r="22" fill="transparent" />
            <g transform={`scale(${0.55 + Math.log10(g.items.length) * 0.19})`}>
              <Beacon id={id} />
            </g>
          </g>
        ))}
      </svg>
      <div className="absolute left-3 top-3 grid overflow-hidden rounded-2xl border border-[#ebcb92]/25 bg-[#031222]/85 text-xl text-[#f3d9a8] shadow-lg">
        <button className="size-11" onClick={() => zoom(2)}>
          +
        </button>
        <button className="size-11" onClick={() => zoom(0.5)}>
          −
        </button>
        <button
          className="size-11"
          aria-label={t('reset')}
          onClick={() => {
            setView(home)
            setPreview(null)
          }}
        >
          ⌂
        </button>
      </div>
      {active && (
        <aside
          data-explorer-preview
          key={active.items[0].id}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && !(e.target as Element).closest('dialog')) setPreview(null)
          }}
          className="absolute bottom-7 right-2 left-2 max-h-[220px] overflow-y-auto overscroll-contain rounded-2xl border border-amber-100/20 bg-[#041425]/95 px-2 text-sm sm:left-auto sm:w-96 sm:max-h-[460px]"
        >
          <div className="sticky top-0 z-10 flex min-h-11 justify-between bg-[#041425] pl-2 text-amber-100">
            <button onClick={() => zoom(4, active.x, active.y)}>
              ⊕ {t('eventCount', { count: active.items.length })}
            </button>
            <button className="size-11" onClick={() => setPreview(null)}>
              ✕
            </button>
          </div>
          {Array.from({ length: Math.ceil(shown / 12) }, (_, index) => (
            <MapPreviews
              key={index}
              items={active.items}
              offset={index * 12}
              initialDetails={initialDetails}
              heart={heart}
            />
          ))}
          {active.items.length > limit && (
            <button className="w-full py-3 text-amber-100" onClick={() => setLimit(limit + 12)}>
              {t('loadMoreMonthEvents')}
            </button>
          )}
        </aside>
      )}
      <footer className="flex justify-end px-4 pb-3 text-[11px] text-slate-400">
        <span>
          Natural Earth · <a href="https://www.geonames.org/">GeoNames</a> ·{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
        </span>
      </footer>
    </section>
  )
}
