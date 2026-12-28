import type { Metadata } from 'next'
import { catalogs } from '../catalogs'
import { publishedLanguages } from '../language-register'
import { fallbackLocale, locales, type Locale } from '../locales'
import { wave1Enabled, wave1ReleaseBuild } from '../wave1'

const vercelPreviewHost = process.env.VERCEL_ENV === 'preview' ? process.env.VERCEL_URL : undefined
const previewOrigin = process.env.UHL_PHASE3_ORIGIN ||
  (vercelPreviewHost ? `https://${vercelPreviewHost}` : 'http://localhost:55388')
const origin = wave1Enabled && !wave1ReleaseBuild ? previewOrigin : 'https://www.ultimatehikingleague.com'

export async function prototypeMetadata(locale: Locale, pathname: string): Promise<Metadata> {
  const d = await catalogs[locale]()
  const { ui } = d
  const path = pathname.split('?')[0]
  const sections: Record<string, [string, string?]> = {
    '/': [ui.rankings, ui.titleDescription],
    '/events': [d.eventList.title, d.eventList.intro],
    '/rules': [d.leagueRules.title, d.leagueRules.intro],
    '/faq': ['FAQ', d.faq.intro],
    '/kontakt': [d.contact.title, d.contact.intro],
    '/datenschutz': [d.privacy.title, d.privacy.intro],
    '/impressum': [d.imprint.title],
    '/disclaimer': [ui.disclaimerLabel, d.disclaimer.intro],
    '/cookie-einstellungen': [d.cookieSettings.title, d.cookieSettings.intro],
    '/search': [d.publicSearch.title, d.publicSearch.intro],
    '/shop': ['ULTIMATE Outdoor Store', d.checkoutPage.intro],
    '/shop/schorschys-wanderkalender-2027': ['Schorschy’s Wanderkalender 2027', d.outdoorStore.productDetails],
    '/shop/bestellinformationen': [d.purchase.title],
    '/shop/widerruf': [d.withdrawal.title],
    '/shop/widerruf/erklaeren': [d.withdrawalStart.title, d.withdrawalStart.intro],
    '/skyscraper': [ui.skyscraperRankingLabel, d.skyscraper.intro],
    '/leaderboard/overall': [ui.allTimeRanking, ui.overallDescription],
    '/leaderboard/country': [ui.countryRanking, ui.countryDescription],
    '/leaderboard/archive': [d.rankNav.archive, ui.pastRankingsDescription],
    '/leaderboard/hoty': ['Hiker of the Year (HOTY)', d.hoty.summary],
    '/leaderboard/hoty/info': ['Hiker of the Year (HOTY) · ' + d.leagueRules.title, d.hotyGuide.intro],
    '/leaderboard/event-reviews': [d.reviews.events, d.eventList.intro],
    '/leaderboard/organizer-reviews': [d.reviews.organizers, ui.eventOrganisers],
    '/division': [ui.divisionRankingLabel, ui.homeRankingsDescription],
    '/division/silver': ['Silver', ui.silverDescription],
    '/division/gold': ['Gold', ui.goldDescription],
    '/division/platinum': ['Platinum', ui.platinumDescription],
  }
  const [label, intro] = sections[path] ?? (path.startsWith('/events/') ? sections['/events']
    : path.startsWith('/organizers/') ? sections['/leaderboard/organizer-reviews'] : [ui.profilesEvents])
  const clean = (value: string) => value.replace(/<[^>]+>|\{[^}]+\}/g, '').replace(/\s+/g, ' ').trim()
  const privatePath = ['/search', '/cookie-einstellungen', '/shop/widerruf/erklaeren'].includes(path)

  const url = (lang: Locale) => `${origin}/${lang}${pathname === '/' ? '' : pathname}`
  return {
    title: clean(label) + ' · Ultimate European Hiking League',
    description: clean(intro || (label + ' · ' + ui.titleDescription)),
    ...(privatePath ? { robots: { index: false, follow: true } } : {}),
    ...(wave1Enabled && !wave1ReleaseBuild ? { robots: { index: false, follow: false } } : {}),
    alternates: {
      canonical: url(locale),
      languages: { ...Object.fromEntries((wave1Enabled ? locales : publishedLanguages).map(code => [code, url(code)])), 'x-default': url(fallbackLocale) },
    },
  }
}
