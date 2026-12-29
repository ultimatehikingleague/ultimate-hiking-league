import type { Language } from '@/i18n/language-register'
import type { Award } from './api'
import { categories } from './copy'

// Family names are indexed by stable code prefix, never by difficulty or translated title.
const labels: Record<Language, string> = {
  de: 'Gesamtdistanz|Einzeldistanz|Saisondistanz|Erreicht',
  en: 'Lifetime distance|Single hike distance|Season distance|Earned',
  fr: 'Distance cumulée|Distance en une randonnée|Distance par saison|Obtenus',
  nl: 'Totale afstand|Afstand per wandeling|Seizoensafstand|Behaald',
  it: 'Distanza totale|Distanza in una singola escursione|Distanza stagionale|Ottenuti',
  es: 'Distancia acumulada|Distancia en una sola caminata|Distancia por temporada|Conseguidos',
  pl: 'Łączny dystans|Dystans jednej wędrówki|Dystans w sezonie|Zdobyte',
  cs: 'Celková vzdálenost|Vzdálenost jedné túry|Vzdálenost za sezónu|Získáno',
  da: 'Samlet distance|Distance på én vandretur|Sæsondistance|Opnået',
  nb: 'Samlet distanse|Distanse på én tur|Sesongdistanse|Oppnådd',
  hu: 'Össztáv|Egy túra távja|Szezonban megtett táv|Megszerzett',
  sv: 'Total distans|Distans på en vandring|Säsongsdistans|Uppnådda',
  is: 'Heildarvegalengd|Vegalengd í einni göngu|Vegalengd á tímabili|Áunnið',
  pt: 'Distância acumulada|Distância numa só caminhada|Distância por época|Conquistadas',
  el: 'Συνολική απόσταση|Απόσταση μίας πεζοπορίας|Απόσταση ανά σεζόν|Κατακτήσεις',
  fi: 'Kokonaismatka|Yhden vaelluksen matka|Kauden matka|Saavutettu',
  sl: 'Skupna razdalja|Razdalja enega pohoda|Razdalja v sezoni|Osvojeno',
  sk: 'Celková vzdialenosť|Vzdialenosť jednej túry|Vzdialenosť za sezónu|Získané',
  et: 'Kogudistants|Ühe matka pikkus|Hooaja distants|Teenitud',
  lt: 'Bendras atstumas|Vieno žygio atstumas|Sezono atstumas|Pelnyta',
  lv: 'Kopējā distance|Viena pārgājiena distance|Sezonas distance|Iegūti',
  sr: 'Ukupna distanca|Distanca jednog pohoda|Distanca u sezoni|Osvojeno',
  ro: 'Distanță totală|Distanță într-o singură drumeție|Distanță pe sezon|Obținute',
  bg: 'Общо разстояние|Разстояние за един преход|Разстояние за сезона|Спечелени',
  hr: 'Ukupna udaljenost|Udaljenost jednog pohoda|Udaljenost u sezoni|Osvojeno',
  ca: 'Distància acumulada|Distància en una sola caminada|Distància per temporada|Aconseguits',
  lb: 'Gesamtdistanz|Distanz op enger Wanderung|Distanz pro Saison|Erreecht',
  ga: 'Fad iomlán|Fad siúlóide aonair|Fad sa séasúr|Bainte amach',
  mt: 'Distanza totali|Distanza f’mixja waħda|Distanza fl-istaġun|Miksuba',
  tr: 'Toplam mesafe|Tek yürüyüşteki mesafe|Sezon mesafesi|Kazanılan',
  rm: 'Distanza totala|Distanza dad ina singula spassegiada|Distanza per stagiun|Cuntanschì',
  cnr: 'Ukupna udaljenost|Udaljenost jednog pohoda|Udaljenost u sezoni|Osvojeno',
  nn: 'Samla distanse|Distanse på éin tur|Sesongdistanse|Oppnådd',
  uk: 'Загальна відстань|Відстань за один похід|Відстань за сезон|Здобуто',
  ru: 'Общая дистанция|Дистанция за один поход|Дистанция за сезон|Получено',
}
export function familyLabels(lang: string) {
  const [a, b, c, earned] = (labels[lang as Language] ?? labels.en).split('|')
  return {
    names: new Map([
      ['champion', 'Champion Collection'],
      ['uhl-en-a', a],
      ['uhl-en-b', b],
      ['uhl-en-c', c],
    ]),
    earned,
  }
}
export const familyKey = (a: Award) =>
  a.family?.key ?? (a.code.startsWith('champion-') ? 'champion' : a.code.replace(/\d+$/, ''))
export function groupAwards(items: Award[], visible: Award[]) {
  const matches = new Set(visible)
  return categories.flatMap((category) => {
    const families = new Map<string, Award[]>()
    for (const a of items) {
      if (a.category !== category) continue
      const key = familyKey(a)
      if (!families.has(key)) families.set(key, [])
      families.get(key)!.push(a)
    }
    const groups = Array.from(families.entries()).flatMap(([key, all]) => {
      const entries = all.filter((a) => matches.has(a)).sort((a, b) => a.tier - b.tier)
      if (!entries.length) return []
      const common = all.every((a) => a.text.description === all[0].text.description)
        ? all[0].text.description
        : ''
      return [
        { key, entries, common, count: all.length, earned: all.filter((a) => a.awards.length > 0).length },
      ]
    })
    return groups.length ? [{ category, groups }] : []
  })
}
export function localizedAward(a: Award, lang: string) {
  const fmt = new Intl.NumberFormat(lang)
  const requirements = a.text.requirements.replace(/\b\d+(?=\s+km\b)/gu, (n) => fmt.format(Number(n)))
  return { ...a, text: { ...a.text, requirements } }
}
