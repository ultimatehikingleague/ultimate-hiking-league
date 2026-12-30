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
const ascent: Record<Language, string> = {
  de: 'Gesamtaufstieg|Einzelaufstieg|Saisonaufstieg|Aufstiegsintensität',
  en: 'Lifetime ascent|Single hike ascent|Season ascent|Climbing intensity',
  fr: 'Dénivelé positif cumulé|Dénivelé positif en une randonnée|Dénivelé positif par saison|Intensité de montée',
  nl: 'Totale stijging|Stijging per wandeling|Stijging per seizoen|Klimintensiteit',
  it: 'Dislivello positivo totale|Dislivello positivo per escursione|Dislivello positivo stagionale|Intensità di salita',
  es: 'Desnivel positivo acumulado|Desnivel positivo en una caminata|Desnivel positivo por temporada|Intensidad de subida',
  pl: 'Łączna suma podejść|Suma podejść na jednej wędrówce|Suma podejść w sezonie|Intensywność podejść',
  cs: 'Celkové stoupání|Stoupání na jedné túře|Stoupání za sezónu|Intenzita stoupání',
  da: 'Samlede højdemeter|Højdemeter på én vandretur|Højdemeter pr. sæson|Stigningsintensitet',
  nb: 'Samlede høydemeter|Høydemeter på én tur|Høydemeter per sesong|Stigningsintensitet',
  hu: 'Összes szintemelkedés|Szintemelkedés egy túrán|Szezonban elért szintemelkedés|Emelkedési intenzitás',
  sv: 'Sammanlagd stigning|Stigning på en vandring|Stigning per säsong|Stigningsintensitet',
  is: 'Heildarhækkun|Hækkun í einni göngu|Hækkun á tímabili|Hækkun á kílómetra',
  pt: 'Desnível positivo acumulado|Desnível positivo numa caminhada|Desnível positivo por época|Intensidade da subida',
  el: 'Συνολική ανάβαση|Ανάβαση σε μία πεζοπορία|Ανάβαση ανά σεζόν|Ένταση ανάβασης',
  fi: 'Kokonaisnousu|Yhden vaelluksen nousu|Kauden nousu|Nousumetrit kilometriä kohti',
  sl: 'Skupni vzpon|Vzpon na enem pohodu|Vzpon v sezoni|Intenzivnost vzpona',
  sk: 'Celkové stúpanie|Stúpanie na jednej túre|Stúpanie za sezónu|Intenzita stúpania',
  et: 'Tõusumeetrid kokku|Ühe matka tõusumeetrid|Hooaja tõusumeetrid|Tõusumeetrid kilomeetri kohta',
  lt: 'Bendras pakilimas|Vieno žygio pakilimas|Sezono pakilimas|Kilimo intensyvumas',
  lv: 'Kopējais kāpums|Kāpums vienā pārgājienā|Sezonas kāpums|Kāpuma intensitāte',
  sr: 'Ukupan uspon|Uspon na jednom pohodu|Uspon u sezoni|Intenzitet uspona',
  ro: 'Urcare cumulată|Urcare într-o singură drumeție|Urcare pe sezon|Intensitatea urcării',
  bg: 'Общо изкачване|Изкачване за един преход|Изкачване за сезона|Интензивност на изкачването',
  hr: 'Ukupan uspon|Uspon na jednom pohodu|Uspon u sezoni|Intenzitet uspona',
  ca: 'Desnivell positiu acumulat|Desnivell positiu en una caminada|Desnivell positiu per temporada|Intensitat de pujada',
  lb: 'Héichtemeter am Ganzen|Héichtemeter op enger Wanderung|Héichtemeter pro Saison|Héichtemeter pro Kilometer',
  ga: 'Dreapadh iomlán|Dreapadh ar shiúlóid amháin|Dreapadh sa séasúr|Déine dreapadóireachta',
  mt: 'Telgħa totali|Telgħa f’mixja waħda|Telgħa fl-istaġun|Intensità tat-telgħa',
  tr: 'Toplam tırmanış|Tek yürüyüşteki tırmanış|Sezonluk tırmanış|Tırmanış yoğunluğu',
  rm: 'Ascensiun totala|Ascensiun durant ina singula spassegiada|Ascensiun per stagiun|Intensitad da l’ascensiun',
  cnr: 'Ukupan uspon|Uspon na jednom pohodu|Uspon u sezoni|Intenzitet uspona',
  nn: 'Samla høgdemeter|Høgdemeter på éin tur|Høgdemeter per sesong|Stigningsintensitet',
  uk: 'Загальний набір висоти|Набір висоти за один похід|Набір висоти за сезон|Інтенсивність підйому',
  ru: 'Общий набор высоты|Набор высоты за один поход|Набор высоты за сезон|Интенсивность подъёма',
}

export function familyLabels(lang: string) {
  const [total, single, season, intensity] = (ascent[lang as Language] ?? ascent.en).split('|')
  const [a, b, c, earned] = (labels[lang as Language] ?? labels.en).split('|')
  return {
    names: new Map([
      ['champion', 'Champion Collection'],
      ['uhl-en-a', a],
      ['uhl-en-b', b],
      ['uhl-en-c', c],
      ['uhl-mo-a', total],
      ['uhl-mo-b', single],
      ['uhl-mo-c', season],
      ['uhl-mo-d', intensity],
    ]),
    earned,
  }
}
export const familyKey = (a: Award) =>
  a.family?.key ?? (a.code.startsWith('champion-') ? 'champion' : a.code.replace(/\d+$/, ''))
export function familyName(award: Award, labels: ReturnType<typeof familyLabels>) {
  return award.family?.title || award.text.family || labels.names.get(familyKey(award))
}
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
  if (a.category === 'performance' || a.category === 'dedication' || a.category === 'exploration' || a.category === 'versatility' || a.category === 'legends') {
    const requirements = a.text.requirements.replace(/\d+(?:\.\d+)?/g, n =>
      new Intl.NumberFormat(lang, {minimumFractionDigits: n.includes('.') ? 1 : 0}).format(Number(n)))
    return {...a, text: {...a.text, requirements}}
  }
  const requirements = a.text.requirements.replace(/\b\d+(?=\s+(?:km|hm)\b)/gu, (n) => fmt.format(Number(n)))
  return { ...a, text: { ...a.text, requirements } }
}
