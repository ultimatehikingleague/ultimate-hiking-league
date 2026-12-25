import { useLocale } from 'next-intl'
import cities from '../events/city-labels.json'
import type { EventCardItem } from './EventCard'

export function project([lat, lon]: number[]) {
  const r = (95 - lat) * 15,
    t = (((lon - 12) * Math.PI) / 180) * 0.79
  return [500 + r * Math.sin(t), r * Math.cos(t) - 280]
}
// Label anchors only. Event positions always come from the calendar.
const regions: Record<string, number[]> = {
  FR: [46.6, 2],
  DE: [51, 10],
  ES: [40, -4],
  PL: [52, 19],
  IT: [43, 12],
  SE: [62, 16],
  FI: [65, 26],
  GB: [54, -2],
  UA: [49, 32],
  RO: [46, 25],
  NO: [61, 8],
  IS: [65, -19],
  GR: [39, 22],
  PT: [39, -8],
  AT: [47, 14],
  IE: [53, -8],
  HU: [47, 19],
  DK: [56, 9],
  CH: [47, 8],
  CZ: [50, 15],
  BG: [43, 25],
  LT: [55, 24],
  EE: [59, 25],
  LV: [57, 25],
  HR: [45, 16],
  BE: [50.5, 4],
  NL: [52, 5],
  RS: [44, 21],
}
type View = { x: number; y: number; z: number }
export default function MapLabels({
  events,
  groups,
  view,
  box,
}: {
  events: EventCardItem[]
  groups: { x: number; y: number }[]
  view: View
  box: number[]
}) {
  const locale = useLocale()
  const [width, height] = box
  const scale = Math.min(width / 864, height / 670) * view.z
  if (!scale) return null
  const mobile = width < 600
  const names = new Intl.DisplayNames([locale], { type: 'region' })
  const labels: { name: string; x: number; y: number; width: number; country: boolean }[] = []
  const screen = ([x, y]: number[]) => [(x - view.x) * scale + width / 2, (y - view.y) * scale + height / 2]
  const markers = groups
    .map((g) => screen([g.x, g.y]))
    .filter(([x, y]) => x >= 0 && y >= 0 && x < width && y < height)
  function add(name: string, point: number[], country = false) {
    const [x, y] = screen(point)
    if (x < 0 || x > width || y < 0 || y > height) return
    const w = name.length * (mobile ? 6.2 : 7.6) + 10
    for (const dy of country ? [0, 14, -14] : [15, -15]) {
      const top = y + dy
      if (
        x - w / 2 < 6 ||
        x + w / 2 > width - 6 ||
        top < 12 ||
        top > height - 12 ||
        (top < 160 && x - w / 2 < 68)
      )
        continue
      if (
        labels.some(
          (l) => l.name === name || (Math.abs(l.x - x) < (l.width + w) / 2 + 8 && Math.abs(l.y - top) < 24),
        )
      )
        continue
      if (markers.some(([a, b]) => Math.abs(a - x) < w / 2 + 5 && Math.abs(b - top) < 13)) continue
      labels.push({ name, x, y: top, width: w, country })
      break
    }
  }
  if (view.z < 4)
    for (const [code, point] of Object.entries(regions)) {
      if (labels.length >= (mobile ? 7 : 16)) break
      add(names.of(code) || code, project(point), true)
    }
  if (view.z >= 2)
    for (const [name, lat, lon] of cities as [string, number, number][]) {
      if (labels.length >= (mobile ? 14 : 38)) break
      add(name, project([lat, lon]))
    }
  if (view.z >= 4)
    for (const e of events) {
      if (labels.length >= (mobile ? 20 : 52)) break
      if (e.point) add(e.city, project(e.point))
    }
  return (
    <g
      pointerEvents="none"
      aria-hidden="true"
      transform={`translate(${view.x} ${view.y}) scale(${1 / scale}) translate(${-width / 2} ${-height / 2})`}
    >
      {labels.map((l) => (
        <text
          key={l.name}
          x={l.x}
          y={l.y}
          textAnchor="middle"
          dominantBaseline="central"
          fill={l.country ? '#e1e9ed' : '#fff4d9'}
          opacity={l.country ? 0.82 : 0.94}
          fontSize={mobile ? 10 : 12}
          fontWeight="500"
          stroke="#041320"
          strokeWidth="3"
          strokeLinejoin="round"
          paintOrder="stroke"
        >
          {l.name}
        </text>
      ))}
    </g>
  )
}
