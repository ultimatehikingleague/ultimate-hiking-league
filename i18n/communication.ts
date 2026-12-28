import { catalogs } from './catalogs'
import { languageNames } from './language-register'
import { isLocale, languageCookie, resolveLocale } from './locales'
import { authLanguageCookie } from './auth-language'

export function requestLanguage(request: Request) {
  const cookies = (request.headers.get('cookie') ?? '').split(';').map(value => value.trim())
  const get = (key: string) => cookies.find(value => value.startsWith(key + '='))?.slice(key.length + 1)
  const stored = get(languageCookie)
  return resolveLocale(isLocale(stored) ? stored : get(authLanguageCookie), request.headers.get('accept-language'))
}

export async function communication(language: unknown) {
  const locale = isLocale(language) ? language : 'en'
  return { locale, tag: languageNames[locale].tag, messages: await catalogs[locale]() }
}
