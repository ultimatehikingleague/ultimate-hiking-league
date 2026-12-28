import { MetadataRoute } from 'next'
import paths from '../i18n/public-paths.json'
import { locales, localExpansion } from '@/i18n/locales'
import { wave1ReleaseBuild } from '@/i18n/wave1'
import { publishedLanguages } from '@/i18n/language-register'

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://www.ultimatehikingleague.com'

  const languages = wave1ReleaseBuild || localExpansion ? locales : publishedLanguages
  const omitted = new Set(['/leaderboard', '/search', '/cookie-einstellungen', '/shop/widerruf/erklaeren'])
  const pages = paths.filter(path => !omitted.has(path))
  // Alternates live in page metadata. Avoid quadratic duplication in XML.
  return [
    ...['', '/overall', '/rules', '/impressum', '/datenschutz', '/kontakt'].map(path => ({ url: baseUrl + path })),
    ...languages.flatMap(locale => pages.map(path => ({
      url: baseUrl + '/' + locale + (path === '/' ? '' : path),
    }))),
  ]
}
