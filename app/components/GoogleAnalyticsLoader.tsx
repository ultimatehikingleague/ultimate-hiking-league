'use client'

import { useEffect, type MouseEvent } from 'react'
import { usePathname } from 'next/navigation'
import { languageNames } from '@/i18n/language-register'
import { supabase } from '../lib/supabase'

const CONSENT_KEY = 'uhl_cookie_consent'
const GA_ID = 'G-M0ST1NQTGQ'
const DISABLE_KEY = `ga-disable-${GA_ID}`
const ROLE_RECHECK_MS = 30_000
const REGISTRATION_CLICK_KEY = 'uhl_registration_cta_click'
const REGISTRATION_CLICK_TTL_MS = 60_000

let approvedPath: string | null = null
let approvalExpiresAt = 0
let lastPageView: string | null = null
let initialized = false
let registrationHandoffActive = false
let registrationAuthStarted = false

function isExcludedPath(path: string) {
  let segments: string[]
  try {
    segments = decodeURIComponent(path).toLowerCase().split('/').filter(Boolean)
  } catch {
    return true
  }
  if (Object.hasOwn(languageNames, segments[0])) segments.shift()
  const [section, subsection] = segments
  return section === 'admin' || (section === 'api' && subsection === 'admin') ||
    section === 'login' || section === 'logout' || section === 'reset-password'
}

function hasAnalyticsConsent() {
  try {
    return window.localStorage.getItem(CONSENT_KEY) === 'accepted_all'
  } catch {
    return false
  }
}

function analyticsAllowed() {
  return Date.now() < approvalExpiresAt && approvedPath === window.location.pathname &&
    (!isExcludedPath(approvedPath) || (registrationHandoffActive && isRegistrationDestination())) &&
    hasAnalyticsConsent()
}

const gtag: (...args: unknown[]) => void = function () {
  // gtag.js expects the Arguments object from Google's tag snippet.
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer.push(arguments)
}

declare global {
  interface Window {
    dataLayer: unknown[]
  }
}

function initializeTag() {
  if (initialized) return
  initialized = true
  window.dataLayer ??= []
  gtag('js', new Date())
  gtag('config', GA_ID, { send_page_view: false })

  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`
  document.head.appendChild(script)
}

function trackPageView(path: string) {
  if (!analyticsAllowed() || lastPageView === path) return
  initializeTag()
  lastPageView = path
  gtag('event', 'page_view', {
    page_location: window.location.href,
    page_title: document.title,
  })
}

function isRegistrationDestination() {
  return window.location.pathname === '/login' &&
    new URLSearchParams(window.location.search).get('mode') === 'register'
}

function pendingRegistrationClick(consume = false): string | null {
  try {
    const raw = sessionStorage.getItem(REGISTRATION_CLICK_KEY)
    if (!raw) return null
    if (consume) sessionStorage.removeItem(REGISTRATION_CLICK_KEY)
    const { path, time } = JSON.parse(raw)
    const language = typeof path === 'string' && path.startsWith('/') ? path.slice(1) : null
    if (path !== '/' && (language === null || !Object.hasOwn(languageNames, language))) return null
    if (!Number.isFinite(time) || time > Date.now() || Date.now() - time >= REGISTRATION_CLICK_TTL_MS) return null
    return new URL(path, window.location.origin).href
  } catch {
    return null
  }
}

export function trackRegistrationCtaClick(event: MouseEvent<HTMLAnchorElement>) {
  if (event.defaultPrevented || !analyticsAllowed()) return

  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    // When the link opens another tab, the source document can still send the event.
    if (initialized) gtag('event', 'home_cta_register_click')
    return
  }

  try {
    // Leave navigation untouched. The destination consumes this event once.
    sessionStorage.setItem(REGISTRATION_CLICK_KEY, JSON.stringify({
      path: window.location.pathname,
      time: Date.now(),
    }))
  } catch {
    // Tracking must never interfere with registration.
  }
}

export function blockRegistrationAnalytics() {
  registrationAuthStarted = true
  registrationHandoffActive = false
  pendingRegistrationClick(true)
}

export default function GoogleAnalyticsLoader() {
  const pathname = usePathname()

  useEffect(() => {
    // The tag checks this opt-out at send time, including for automatic events.
    // Read the current URL so history changes fail closed before React rerenders.
    Object.defineProperty(window, DISABLE_KEY, {
      configurable: true,
      get: () => !analyticsAllowed(),
    })

    const path = window.location.pathname
    if (lastPageView !== path) lastPageView = null
    const registration = isRegistrationDestination() && Boolean(pendingRegistrationClick())
    if (isExcludedPath(path) && !registration) return

    let check: AbortController | undefined
    let retry: ReturnType<typeof setTimeout> | undefined
    let registrationEventQueued = false

    function stopCheck() {
      approvedPath = null
      registrationHandoffActive = false
      check?.abort()
      clearTimeout(retry)
    }

    function recheck() {
      stopCheck()
      if (window.location.pathname !== path || !hasAnalyticsConsent()) return

      const pending = new AbortController()
      check = pending
      // Supabase auth subscribers run under its session lock.
      retry = setTimeout(() => void verifySession(pending.signal), 0)
    }

    async function verifySession(signal: AbortSignal) {
      let recheckRole = true
      try {
        const { data: { session }, error } = await supabase.auth.getSession()
        if (error || signal.aborted) return

        if (registration) {
          if (session || registrationAuthStarted || !isRegistrationDestination() || !hasAnalyticsConsent()) {
            pendingRegistrationClick(true)
            return
          }
          const source = registrationEventQueued ? null : pendingRegistrationClick(true)
          if (!source && !registrationEventQueued) return
          approvedPath = path
          approvalExpiresAt = Infinity
          registrationHandoffActive = true
          recheckRole = false
          if (source) {
            registrationEventQueued = true
            initializeTag()
            gtag('event', 'home_cta_register_click', { page_location: source })
          }
          return
        }

        recheckRole = Boolean(session)
        if (session) {
          const { data: admin, error: roleError } = await supabase
            .from('admin_users')
            .select('user_id')
            .eq('user_id', session.user.id)
            .abortSignal(signal)
            .maybeSingle()
          if (admin || roleError) return
        }

        if (signal.aborted || window.location.pathname !== path || !hasAnalyticsConsent()) return
        approvedPath = path
        approvalExpiresAt = session ? Date.now() + ROLE_RECHECK_MS : Infinity
        trackPageView(path)
      } catch {
        approvedPath = null
      } finally {
        if (recheckRole && !signal.aborted) retry = setTimeout(recheck, ROLE_RECHECK_MS)
      }
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange(recheck)
    function onConsentStorage(event: StorageEvent) {
      if (event.key === CONSENT_KEY || event.key === null) recheck()
    }

    function onPageHide(event: PageTransitionEvent) {
      // A cached document can return with a different session.
      if (event.persisted) stopCheck()
    }

    window.addEventListener('uhl-consent-updated', recheck)
    window.addEventListener('storage', onConsentStorage)
    window.addEventListener('focus', recheck)
    window.addEventListener('pageshow', recheck)
    window.addEventListener('pagehide', onPageHide)
    recheck()

    return () => {
      stopCheck()
      subscription.unsubscribe()
      window.removeEventListener('uhl-consent-updated', recheck)
      window.removeEventListener('storage', onConsentStorage)
      window.removeEventListener('focus', recheck)
      window.removeEventListener('pageshow', recheck)
      window.removeEventListener('pagehide', onPageHide)
    }
  }, [pathname])

  return null
}
