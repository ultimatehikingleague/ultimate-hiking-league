'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import Link from '@/i18n/prototype/LocalizedLink'
import { supabase } from '../lib/supabase'
import { trackRegistrationCtaClick } from './GoogleAnalyticsLoader'

export default function HomeRegistrationCta() {
  const t = useTranslations('ui')
  const [isSignedOut, setIsSignedOut] = useState(false)

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsSignedOut(!session)
    })

    return () => subscription.unsubscribe()
  }, [])

  if (!isSignedOut) return null

  return (
    <Link
      href="/login?mode=register"
      className="mt-4 inline-flex min-h-13 max-w-full items-center justify-center rounded-xl bg-white px-5 py-3 text-base font-bold text-stone-950 outline-offset-4 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-white sm:px-7"
      onClick={trackRegistrationCtaClick}
    >
      <span>{t('homeJoin')}{' '}<span aria-hidden="true">→</span></span>
    </Link>
  )
}
