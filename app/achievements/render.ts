import { yearUnit } from './yearUnit'
import { awardDesign, yearFor } from './endurance'
import type { Owned } from './api'

export function artwork(emblem: string, season: number) {
  return emblem.replace(/\/2026\.webp$/, '/' + season + '.webp')
}

export function paint(
  target: HTMLCanvasElement,
  award: Owned,
  lang: string,
  photo: HTMLImageElement | undefined,
  layers: HTMLImageElement[],
  x: number,
  y: number,
  zoom: number,
) {
  const height = target.height
  const c = target.getContext('2d')!
  c.imageSmoothingEnabled = true
  c.imageSmoothingQuality = 'high'
  c.fillStyle = '#191a1d'
  c.fillRect(0, 0, 1080, height)
  if (photo) {
    const ratio = Math.max(1080 / photo.width, height / photo.height) * zoom
    const w = photo.width * ratio,
      h = photo.height * ratio
    c.drawImage(photo, ((1080 - w) * (1 - x)) / 2, ((height - h) * (1 - y)) / 2, w, h)
  }
  if (layers.length !== 2) return
  const [badge, frame] = layers
  const story = height === 1920,
    square = height === 1080
  const choose = (s: number, f: number, q: number) => (story ? s : square ? q : f)
  const size = choose(432, 389, 324),
    left = choose(509, 460, 402)
  c.drawImage(frame, 0, 0, 1080, height)
  c.drawImage(badge, choose(54, 48, 48), choose(1106, 789, 636), size, size)
  const palette: Record<string, string[]> = {
    'champion-gold': ['#db9d3e', '#fff9d9', '#ffe19b', '#e0a247', '#fff6cf'],
    'champion-platinum': ['#bc90f2', '#fff', '#f1eafa', '#c099ec', '#f6efff'],
    'champion-skyscraper': ['#88ceff', '#fff', '#e1f8ff', '#85c8ed', '#f1ffff'],
  }
  const tint = awardDesign(award.code)?.color
  const colors = tint
    ? [tint, '#fff', '#fff', tint, '#fff']
    : (palette[award.code] ?? ['#9aa4b1', '#fff', '#f9faff', '#abb3be', '#f8f8fb'])
  function foil(text: string, x: number, y: number, size: number, width: number, spacing: number) {
    c.font = 'bold ' + size + 'px Arial, sans-serif'
    c.letterSpacing = spacing + 'px'
    const max = Math.min(1, width / Math.max(1, c.measureText(text).width))
    c.font = 'bold ' + Math.floor(size * max) + 'px Arial, sans-serif'
    const grad = c.createLinearGradient(x, y - size * 0.74 * max, x, y)
    colors.forEach((v, i) => grad.addColorStop(i / 4, v))
    c.fillStyle = grad
    c.fillText(text, x, y, width)
  }
  c.textAlign = 'right'
  foil(String(yearFor(award)), story ? 993 : 988, choose(1260, 890, 714), 30, 90, 2)
  c.textAlign = 'left'
  const font = choose(69, 72, 64)
  const width = 985 - left
  c.font = 'bold ' + font + 'px Arial, sans-serif'
  c.letterSpacing = '1px'
  const words = award.name.trim().toLocaleUpperCase(lang).split(/\s+/)
  // The account supplies one immutable display name. Keep full words and balance long names.
  let parts = [words.join(' ')]
  let widest = Infinity
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')]
    const measure = Math.max(...pair.map((part) => c.measureText(part).width))
    if (measure < widest) {
      widest = measure
      parts = pair
    }
  }
  const fit = parts.length === 1 ? font : Math.max(1, Math.min(font, Math.floor((font * width) / widest)))
  const first = choose(1328, 962, 778),
    second = choose(1398, 1035, 841)
  parts.forEach((s, i) =>
    foil(s, left - 2, parts.length === 1 ? (first + second) / 2 : i ? second : first, fit, width, 1),
  )
  if (award.value != null) {
    const sky = award.unit === 'm',
      digits = award.code.startsWith('uhl-ve-') || award.code.startsWith('uhl-ex-') || award.code.startsWith('uhl-de-') || sky || award.unit === 'events' || award.unit === 'activities' ? 0 : 2
    const value = new Intl.NumberFormat(lang, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(award.value)
    c.letterSpacing = '0px'
    c.font = 'bold ' + (square ? 49 : 54) + 'px Arial, sans-serif'
    c.fillStyle = '#fff'
    const at = choose(1485, 1120, 919),
      limit = 890 - left
    const legendLine = awardDesign(award.code)?.legendLine
    if (legendLine || award.code.startsWith('uhl-ve-')) {
      const line = legendLine ?? (value + ' ' + yearUnit(award.unit, lang))
      const available = 985 - left
      for (let size = story ? 36 : 34; size >= 18; size--) {
        c.font = 'bold ' + size + 'px Arial, sans-serif'
        if (c.measureText(line).width <= available) break
      }
      c.fillText(line, left, at, available)
      return
    }
    c.fillText(value, left, at, limit)
    const gap = Math.min(limit, c.measureText(value).width)
    c.font = (story ? 36 : 34) + 'px Arial, sans-serif'
    c.fillStyle = '#dadce2'
    c.fillText(yearUnit(award.unit, lang), left + gap + 18, at, 985 - left - gap - 18)
  }
}
