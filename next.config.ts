import createNextIntlPlugin from 'next-intl/plugin'
import type { NextConfig } from 'next'
import { registeredLanguages } from './i18n/language-register'
import { locales, localExpansion } from './i18n/locales'
import publicPaths from './i18n/public-paths.json'
import { wave1Enabled, wave1ReleaseBuild } from './i18n/wave1'

const productionBuild = process.env.VERCEL_ENV === 'production'
if (productionBuild && !wave1ReleaseBuild) {
  throw new Error('Building the FR/NL production release requires explicit release configuration.')
}

if (localExpansion && (process.env.VERCEL || process.env.VERCEL_ENV)) {
  throw new Error('The language expansion requires local development.')
}

if (wave1Enabled) {
  const backend = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'https://unconfigured.invalid')
  const localBackend = ['localhost', '127.0.0.1', '[::1]'].includes(backend.hostname)
  if (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      (productionBuild ? localBackend || backend.protocol !== 'https:' || backend.hostname === 'unconfigured.invalid' :
        !localBackend || process.env.NEXT_PUBLIC_ACTIVITY_IMPORT_ENABLED !== 'true')) {
    throw new Error(productionBuild ? 'FR/NL production build requires the existing HTTPS Supabase configuration.' :
      'FR/NL preview requires a loopback Supabase fixture.')
  }
}

const inactive = registeredLanguages.filter(code => !locales.some(active => active === code))
const publicSegments = publicPaths.filter(path => /^\/[^/]+$/.test(path)).map(path => path.slice(1) + '$')
const unavailable = '/language-route-unavailable/not-found'
const nextConfig: NextConfig = {
  async headers() {
    return wave1Enabled && !wave1ReleaseBuild ? [{ source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] }] : []
  },
  async rewrites() {
    return { beforeFiles: [
      // Only public language URLs may reach the shared tree. Keep /[hiker] independent.
      { source: '/localized/:path*', destination: unavailable },
      ...(inactive.length ? [{ source: `/:inactive(${inactive.join('|')})/:rest*`, destination: unavailable }] : []),
      { source: `/:locale(${locales.join('|')})/:slug((?!${publicSegments.join('|')}|[1-9][0-9]*$)[^/]+)`, destination: unavailable },
      { source: `/:locale(${locales.join('|')})/:rest*`, destination: '/localized/:locale/:rest*' },
    ], afterFiles: [], fallback: [] }
  },
}
export default createNextIntlPlugin()(nextConfig)
