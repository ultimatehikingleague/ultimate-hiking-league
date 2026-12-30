import legends from './legends.json'
import versatility from './versatility.json'
import exploration from './exploration.json'
import dedication from './dedication.json'
import performance from './performance.json'
import distance from './endurance.json'
import ascent from './mountaineering.json'

import annual from './annual.json'

const designs = { ...legends, ...versatility, ...exploration, ...dedication, ...performance, ...distance, ...ascent, ...annual }

type Design = { color: string; legendLine?: string; original?: number; year?: number[] }
export function awardDesign(code: string): Design | undefined {
  return Object.hasOwn(designs, code) ? designs[code as keyof typeof designs] : undefined
}

export function yearFor(award: { season: number; date: string }) {
  if (award.season) return award.season
  return Number(
    new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Europe/Berlin' }).format(
      new Date(award.date),
    ),
  )
}

// Use the approved 2026 original when possible. For other years only its interchangeable date layer changes.
export async function badgeUrl(code: string, emblem: string, year: number, country?: string | null) {
  const design = awardDesign(code)
  const national = code === 'uhl-aa-e01'
  if (!design?.year || (!national && (!year || year === (design.original ?? 2026)))) return emblem
  const image = new Image()
  image.src = emblem.replace('/badge.webp', '/undated.webp').replace('/detail.webp', '/detail-undated.webp')
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = image.naturalWidth
  const c = canvas.getContext('2d')!
  c.scale(canvas.width / 512, canvas.height / 512)
  c.drawImage(image, 0, 0, 512, 512)
  const [center, width] = design.year
  const y = 16 + 1.6 * center,
    w = 1.6 * width
  c.font = 'bold ' + Math.round(w * 0.37) + 'px Georgia, serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const foil = c.createLinearGradient(0, y - w * 0.15, 0, y + w * 0.15)
  foil.addColorStop(0, '#fffbe9')
  foil.addColorStop(0.55, design.color)
  foil.addColorStop(1, '#ffecbb')
  c.fillStyle = foil
  const land = national && country ? country.toUpperCase() : ''
  if (land) c.fillText(land, 217, y, 44)
  c.fillText(String(year || design.original), land ? 285 : 256, y, w)
  return canvas.toDataURL()
}
