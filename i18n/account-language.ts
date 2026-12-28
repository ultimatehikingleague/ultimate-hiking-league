import { isLocale, locales, resolveLanguage, type Locale } from './locales'

export function accountLanguage(metadata: Record<string, unknown>, fallback: Locale, explicit?: Locale) {
  // Only an intentional language choice may change an existing UHL preference.
  if (explicit && isLocale(explicit)) return explicit
  for (const key of ['uhl_language', 'preferred_language', 'language', 'locale']) {
    const value = metadata[key]
    if (typeof value !== 'string' || !value.trim()) continue
    if (isLocale(value)) return value
    const code = resolveLanguage(null, value.replaceAll('_', '-'), locales, 'en')
    if (key === 'uhl_language') return null // preserve a prior variant or inactive language
    if (code !== 'en' || /^en($|[-_])/i.test(value)) return code
  }
  return fallback
}

export async function rememberAccountLanguage(fallback: string, explicit = false) {
  if (!isLocale(fallback)) return
  const { supabase } = await import('../app/lib/supabase')
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user || user.id !== session.user.id) throw new Error('Language unavailable')
  const selected = accountLanguage(user.user_metadata, fallback, explicit ? fallback : undefined)
  if (!selected) return
  if (user.user_metadata.uhl_language !== selected) {
    const result = await supabase.auth.updateUser({ data: { uhl_language: selected } })
    if (result.error) throw new Error('Language unavailable')
  }
  return selected
}
